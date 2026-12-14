import { h } from "../../foundation/ui/dom.js";
import { t } from "../../i18n.js";
import { NOTE_KINDS } from "../../domain/schema.js";
import { card, list, segmented, actions, action } from "../components.js";
import { noteRow } from "../rows.js";
import { noteForm } from "../forms.js";

const view = { kind: "", query: "" };

export function notes(ctx) {
    const results = h("div");
    // Only the list re-renders while typing, so the search box keeps focus.
    const draw = () => {
        const q = view.query.trim().toLowerCase();
        results.replaceChildren(list(ctx.data.notes
            .filter(x => (!view.kind || x.kind === view.kind) && (!q || `${x.title} ${x.body}`.toLowerCase().includes(q)))
            .sort((a, b) => b.pinned - a.pinned || b.createdAt - a.createdAt)
            .map(x => noteRow(ctx, x))));
    };
    draw();
    return [
        actions(action(`+ ${t("noteItem")}`, `${t("add")} ${t("noteItem")}`, () => noteForm(ctx), "primary")),
        segmented([["", t("all")], ...NOTE_KINDS.map(([id]) => [id, t(id)])], view.kind, v => { view.kind = v; ctx.render(); }),
        card(null,
            h("input.form-control.mb-2", { type: "search", placeholder: t("search"), "aria-label": t("search"), value: view.query, oninput: e => { view.query = e.target.value; draw(); } }),
            results)
    ];
}
