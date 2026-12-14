import { h } from "../../foundation/ui/dom.js";
import { t } from "../../i18n.js";
import { today } from "../../domain/dates.js";
import { STORES } from "../../domain/schema.js";
import { exportJSON, importJSON } from "../../services/backup.js";
import { card, toast, dateText } from "../components.js";
import { menu } from "../menu.js";
import { exportCSV } from "../../services/export.js";
import { demoOps } from "../../services/demo.js";
import { supported } from "../../services/autobackup.js";
import { canInstall, isInstalled, install } from "../install.js";
import { accountCard } from "../account.js";

function download(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    h("a", { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function settings(ctx) {
    const { data, service, db } = ctx;
    const s = data.settings;
    // Signed in, a restore or wipe reaches the account and the other devices too.
    const synced = Boolean(ctx.account.user);
    const select = (key, values, label) => h("label.form-label.d-block.mb-3", {}, t(label),
        h("select.form-select.mt-1", { value: s[key], onchange: e => ctx.run(() => service.saveSettings({ [key]: e.target.value })) },
            values.map(([v, text]) => h("option", { value: v }, text))));
    const file = h("input.d-none", {
        type: "file", accept: "application/json,.json",
        onchange: async e => {
            const [chosen] = e.target.files;
            if (chosen && confirm(t(synced ? "confirmRestoreSynced" : "confirmRestore"))) {
                await ctx.run(async () => { await importJSON(db, await chosen.text()); toast(t("restored")); });
            }
            e.target.value = "";
        }
    });
    const auto = ctx.autoBackup;
    // Picking a file can be cancelled; that is not a failure.
    const choose = () => ctx.run(() => auto.choose().catch(e => { if (e.name !== "AbortError") throw e; }));
    const state = supported() ? auto.state() : "unsupported";
    return [
        card(t("general"),
            select("lang", [["ar", "العربية"], ["en", "English"]], "language"),
            select("theme", ["auto", "light", "dark"].map(v => [v, t(v)]), "theme")),
        accountCard(ctx),
        !isInstalled() && card(t("install"),
            canInstall()
                ? h("button.btn.btn-sm.btn-primary", { type: "button", onclick: async () => { await install(); ctx.render(); } }, t("install"))
                : h("p.small.text-body-secondary.mb-0", {}, t("installHint"))),
        card(t("data"),
            h("p.small.text-body-secondary", {}, t("dataHint"), " ", s.lastBackup ? t("lastBackup", dateText(s.lastBackup)) : t("noBackup")),
            h("p.small", { role: "status" }, t(`auto_${state}`)),
            file,
            menu([
                {
                    label: t("backup"), icon: "↓", onclick: () => ctx.run(async () => {
                        download(`notes-${today()}.json`, exportJSON(await service.load()), "application/json");
                        await service.saveSettings({ lastBackup: today() });
                    })
                },
                { label: t("restore"), icon: "↑", onclick: () => file.click() },
                { label: t("csv"), icon: "≡", onclick: () => download(`notes-${today()}.csv`, exportCSV(data), "text/csv") },
                supported() && { label: t("autoChoose"), icon: "⟳", onclick: choose },
                state === "locked" && { label: t("autoUnlock"), icon: "🔓", onclick: () => ctx.run(auto.unlock) },
                supported() && state !== "off" && { label: t("autoStop"), icon: "■", onclick: () => ctx.run(auto.stop) },
                { label: t("demo"), icon: "✦", onclick: () => confirm(t("confirmDemo")) && ctx.run(async () => {
                    await db.commit(demoOps({ lang: s.lang }));
                    toast(t("saved"));
                }) },
                { label: t("wipe"), icon: "✕", onclick: () => confirm(t(synced ? "confirmWipeSynced" : "confirmWipe")) && ctx.run(async () => {
                    // Disconnect first so the backup file keeps the last data.
                    await auto.stop();
                    await db.commit([...STORES, "settings"].map(store => ({ store, clear: true })));
                }) }
            ], { text: t("manageData"), label: t("manageData") }))
    ];
}
