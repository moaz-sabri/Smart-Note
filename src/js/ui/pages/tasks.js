import { t } from "../../i18n.js";
import { card, list, segmented, actions, action } from "../components.js";
import { taskRow } from "../rows.js";
import { taskForm } from "../forms.js";

const view = { filter: "open" };

export function tasks(ctx) {
    const rows = ctx.data.tasks
        .filter(x => view.filter === "all" || x.done === (view.filter === "done"))
        .sort((a, b) => a.done - b.done || (a.plannedDate || "9999").localeCompare(b.plannedDate || "9999") || b.createdAt - a.createdAt);
    return [
        actions(action(`+ ${t("task")}`, `${t("add")} ${t("task")}`, () => taskForm(ctx), "primary")),
        segmented([["open", t("open")], ["done", t("done")], ["all", t("all")]], view.filter, v => { view.filter = v; ctx.render(); }),
        card(null, list(rows.map(x => taskRow(ctx, x))))
    ];
}
