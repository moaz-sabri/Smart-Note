import { t } from "../../i18n.js";
import { card, list, actions, action } from "../components.js";
import { habitRow } from "../rows.js";
import { habitForm } from "../forms.js";

export function habits(ctx) {
    const rows = [...ctx.data.habits].sort((a, b) => b.active - a.active || a.createdAt - b.createdAt);
    return [
        actions(action(`+ ${t("habit")}`, `${t("add")} ${t("habit")}`, () => habitForm(ctx), "primary")),
        card(null, list(rows.map(x => habitRow(ctx, x))))
    ];
}
