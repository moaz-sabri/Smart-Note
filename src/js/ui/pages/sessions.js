import { t } from "../../i18n.js";
import { isActive } from "../../domain/sessions.js";
import { card, list, row, button, actions, action, meta, categoryIcon } from "../components.js";
import { sessionRow, activeCard } from "../rows.js";
import { freeSessionForm, planSessionForm, templateForm, editItem, removeItem } from "../forms.js";
import { menu } from "../menu.js";

const byWhen = (a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);

export function sessions(ctx) {
    const { data, service, run } = ctx;
    const active = data.sessions.find(isActive);
    const planned = data.sessions.filter(s => s.status === "planned").sort(byWhen);
    const history = data.sessions.filter(s => s.status === "done").sort((a, b) => byWhen(b, a)).slice(0, 100);
    return [
        actions(
            action(`▶ ${t("shortFree")}`, t("freeSession"), () => freeSessionForm(ctx), "primary", { disabled: Boolean(active) }),
            action(`◷ ${t("shortPlan")}`, t("planSession"), () => planSessionForm(ctx)),
            action(`+ ${t("template")}`, `${t("add")} ${t("template")}`, () => templateForm(ctx))),
        active && activeCard(ctx, active),
        card(t("planned"), list(planned.map(s => sessionRow(ctx, s)))),
        card(t("templates"), list(data.templates.map(x => row({
            lead: categoryIcon(x.category), title: x.title, subtitle: meta(t("min", x.minutes), x.note),
            end: button(`▶ ${t("start")}`, () => run(() => service.startSession({ ...x, id: undefined })), "outline-primary", { disabled: Boolean(active) }),
            actions: menu([editItem(() => templateForm(ctx, x)), removeItem(ctx, "templates", x.id)])
        })))),
        card(t("history"), list(history.map(s => sessionRow(ctx, s))))
    ];
}
