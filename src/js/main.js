// Composition root: wires storage → service → pages.
import { openIdb } from "./repositories/idb.js";
import { STORES, clean } from "./domain/schema.js";
import { createService, ActiveSessionError } from "./services/app.js";
import { setLang, getLang, dir, t } from "./i18n.js";
import { h } from "./foundation/ui/dom.js";
import { toast } from "./ui/components.js";
import { watchSession } from "./ui/watch.js";
import { watchInstall } from "./ui/install.js";
import { createAutoBackup } from "./services/autobackup.js";
import { freeSessionForm, taskForm, noteForm } from "./ui/forms.js";
import { today } from "./ui/pages/today.js";
import { tasks } from "./ui/pages/tasks.js";
import { sessions } from "./ui/pages/sessions.js";
import { notes } from "./ui/pages/notes.js";
import { habits } from "./ui/pages/habits.js";
import { reports } from "./ui/pages/reports.js";
import { settings } from "./ui/pages/settings.js";
import { help } from "./ui/pages/help.js";
import { tip } from "./ui/tip.js";
import { icon } from "./ui/icons.js";
import { createTheme } from "./foundation/theme.js";
import { registerPwa } from "./foundation/pwa.js";
import { tracked, createSync } from "./foundation/sync.js";
import * as account from "./foundation/account.js";

// Settings and the guide sit in the header, not in the tabs.
const PAGES = { today, tasks, sessions, notes, habits, reports, settings, help };
const TABS = ["today", "tasks", "sessions", "notes", "habits", "reports"];
// The guide topic behind each page's "?".
const TIPS = { today: "start", tasks: "tasks", sessions: "sessions", notes: "notes", habits: "habits", reports: "reports", settings: "data" };
// Targets of the manifest shortcuts.
const QUICK = new Map([["new-session", freeSessionForm], ["new-task", taskForm], ["new-note", noteForm]]);
const appTheme = createTheme();
const SYNC_DELAY = 2000;
const SYNC_EVERY = 60000;
const AUTH_ERRORS = ["state", "failed", "unavailable", "expired", "denied"];

async function boot() {
    const store = await openIdb();
    const local = tracked(store, { stores: STORES });
    const sync = createSync({ store, api: account.api, stores: STORES, clean });
    let autoBackup = null;
    let syncTimer = 0;
    // Every committed change is mirrored to the backup file, if one was chosen, and synced when signed in.
    const db = {
        all: store.all,
        commit: async ops => {
            const changed = await local.commit(ops);
            autoBackup?.schedule();
            if (changed && ctx.account.user) {
                clearTimeout(syncTimer);
                syncTimer = setTimeout(runSync, SYNC_DELAY);
            }
        }
    };
    const service = createService(db);
    const ctx = { db, service, data: null, account: { enabled: false, user: null, offline: false, pending: 0, lastSync: 0 } };
    const idle = () => !document.querySelector("dialog[open]");
    const current = () => {
        const name = location.hash.slice(1).split("/")[0];
        return Object.hasOwn(PAGES, name) ? name : "today";
    };

    function applyAppearance() {
        const { lang, theme } = ctx.data.settings;
        setLang(lang);
        document.documentElement.lang = getLang();
        document.documentElement.dir = dir();
        appTheme.set(theme);
        // setLang() also switches <link id="app-css"> between app.css and app.rtl.css (Foundation).
    }

    let shown = "";
    ctx.render = () => {
        const name = current();
        document.getElementById("nav").replaceChildren(...TABS.map(key =>
            h("a.nav-link", { href: `#${key}`, class: key === name && "active", "aria-current": key === name && "page" },
                icon(key), h("span", {}, t(key)))));
        document.title = `${t(name)} · Notes`;
        for (const [id, page, content] of [["help-link", "help", t("questionMark")], ["settings-link", "settings", icon("settings")]]) {
            const link = document.getElementById(id);
            link.replaceChildren(content);
            link.setAttribute("aria-label", t(page));
            link.classList.toggle("active", name === page);
        }
        const content = [typeof PAGES[name] === "function" && PAGES[name](ctx)].flat(Infinity).filter(Boolean);
        const toolbar = content[0]?.classList.contains("page-actions") && content.shift();
        document.getElementById("main").replaceChildren(
            h("div.page-head", {}, h("h1.h4", {}, t(name)), TIPS[name] && tip(TIPS[name]), toolbar), ...content);
        const topic = name === "help" && document.getElementById(`help-${location.hash.split("/")[1]}`);
        if (topic) topic.scrollIntoView({ block: "center" });
        else if (name !== shown) scrollTo(0, 0);
        shown = name;
    };
    ctx.refresh = async () => {
        ctx.data = await service.load();
        applyAppearance();
        ctx.render();
    };
    ctx.run = async action => {
        try {
            await action();
        } catch (e) {
            if (!(e instanceof ActiveSessionError)) console.error(e);
            toast(t(e instanceof ActiveSessionError ? "busy" : "failed"), true);
        }
        await ctx.refresh();
    };

    // Optional account: pull/push now and then; the app never waits for it.
    async function syncState() {
        ctx.account.pending = await sync.pending();
        ctx.account.lastSync = (await sync.meta()).at;
    }
    async function runSync(manual = false) {
        if (!ctx.account.user) return;
        try {
            const result = await sync.sync();
            ctx.account.offline = false;
            if (result?.rejected.length) toast(t("sync.limit", result.rejected.length), true);
            else if (manual) toast(t("sync.done"));
            if (result?.applied) ctx.data = await service.load();
        } catch (e) {
            ctx.account.offline = e.status === 0;
            if (e.status === 401) {
                ctx.account.user = null;
                await sync.release();
                toast(t("account.error.expired"), true);
            } else if (manual) {
                toast(t(ctx.account.offline ? "account.offline" : "sync.failed"), true);
            }
            if (e.status !== 0 && e.status !== 401) console.warn("sync failed:", e.code);
        }
        await syncState();
        if (idle()) ctx.render();
    }
    ctx.sync = {
        now: () => runSync(true),
        login: account.login,
        async logout() {
            // A failed last sync is not fatal: pending() below still warns about unsent changes.
            await sync.sync().catch((error) => console.warn("[sync] final sync before logout failed", error));
            const pending = await sync.pending();
            if (pending && !confirm(t("account.logoutPending", pending))) return;
            try {
                await account.logout();
            } catch (e) {
                if (e.status === 0) return toast(t("account.offline"), true);
            }
            await sync.release();
            ctx.account.user = null;
            toast(t("account.signedOut"));
            ctx.render();
        }
    };
    async function initAccount() {
        const back = account.takeReturn();
        try {
            Object.assign(ctx.account, await account.status(), { offline: false });
        } catch {
            ctx.account.offline = Boolean((await sync.meta()).owner);
            return;
        }
        if (ctx.account.user) {
            if (await sync.adopt(String(ctx.account.user.id)) === "replaced") {
                toast(t("account.replaced"));
                ctx.data = await service.load();
            }
            await runSync();
        } else if ((await sync.meta()).cursor !== null) {
            await sync.release();   // the session ended elsewhere: stay local
        }
        if (back === "signed_in") toast(t("account.signedIn"));
        else if (back) toast(t(`account.error.${AUTH_ERRORS.includes(back) ? back : "failed"}`), true);
        await syncState();
        if (idle()) ctx.render();
    }

    autoBackup = createAutoBackup(service.load, () => {
        if (ctx.data && !document.querySelector("dialog[open]")) ctx.render();
    });
    ctx.autoBackup = autoBackup;
    await ctx.refresh();
    const quick = () => {
        const action = QUICK.get(location.hash.slice(1));
        if (!action) return;
        history.replaceState(null, "", "#today");
        ctx.render();
        document.querySelector("dialog[open]")?.close();
        action(ctx);
    };
    addEventListener("hashchange", () => { ctx.render(); quick(); });
    watchInstall(() => { if (!document.querySelector("dialog[open]")) ctx.render(); });
    quick();
    autoBackup.init().then(ctx.render).catch(e => console.warn(e));
    initAccount().catch(e => console.warn(e));
    addEventListener("online", () => runSync());
    setInterval(() => { if (!document.hidden) runSync(); }, SYNC_EVERY);
    // Other tabs may have changed the data while this one was hidden.
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden && idle()) ctx.refresh().then(() => runSync());
    });
    watchSession(() => ctx.data);
    // Ask the browser not to evict the database under storage pressure.
    navigator.storage?.persist?.();
    // Service workers need HTTPS or localhost; without one the app still runs, only not offline.
    // A new build is applied at once; the page reloads with it.
    registerPwa({ onUpdate: update => { toast(t("updated")); update(); } });
}

boot().catch(e => {
    console.error(e);
    document.getElementById("main").textContent = "تعذر فتح قاعدة البيانات المحلية. Could not open the local database.";
});
