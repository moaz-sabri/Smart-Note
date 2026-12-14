// A modal form built from field descriptions, on the native <dialog>.
// A "presets" field is a row of shortcut buttons that fill another field (its target).
import { h } from "../foundation/ui/dom.js";
import { t } from "../i18n.js";
import { ValidationError } from "../domain/schema.js";
import { ActiveSessionError } from "../services/app.js";
import { toast } from "./components.js";

// "choice": segmented buttons. "tiles": icon and name. "multi": several choices.
function options(f, value) {
    const tiles = f.kind === "tiles";
    const multi = f.kind === "multi";
    return h(tiles ? "div.tiles" : multi ? "div.choices.is-wrap" : "div.choices", { id: `f-${f.name}`, role: multi ? "group" : "radiogroup", "aria-label": f.label },
        f.options.map(([v, label, icon]) => h("label", {},
            h("input.btn-check", { type: multi ? "checkbox" : "radio", name: f.name, value: String(v), checked: multi ? value?.includes(v) : v === value }),
            h(tiles ? "span.tile" : "span.segment", {}, icon && h("span.tile-icon", { "aria-hidden": "true" }, icon), label))));
}

// The target input stays the single source of truth; the buttons only mirror it.
function wirePresets(f, group, input) {
    const mirror = () => group.querySelectorAll("input").forEach(r => { r.checked = r.value === input.value; });
    group.addEventListener("change", e => { input.value = e.target.value; });
    input.addEventListener("input", mirror);
    mirror();
}

function control(f, value) {
    if (f.kind === "presets") return options({ ...f, kind: "choice" }, undefined);
    if (["choice", "tiles", "multi"].includes(f.kind)) return options(f, value);
    const base = { name: f.name, id: `f-${f.name}`, required: f.required, value: value ?? "", dir: "auto" };
    if (f.kind === "textarea") return h("textarea.form-control", { ...base, rows: f.rows ?? 3, maxlength: f.max });
    if (f.kind === "check") return h("input.form-check-input", { id: base.id, type: "checkbox", checked: Boolean(value) });
    return h("input.form-control", { ...base, type: f.kind ?? "text", maxlength: f.max, min: f.min, dir: f.kind ? undefined : "auto" });
}

function read(f, el) {
    if (f.kind === "choice" || f.kind === "tiles") return el.querySelector("input:checked")?.value ?? "";
    if (f.kind === "multi") return [...el.querySelectorAll("input:checked")].map(i => f.options.find(o => String(o[0]) === i.value)[0]);
    if (f.kind === "check") return el.checked;
    if (f.kind === "number") return el.value.trim() ? Number(el.value) : f.fallback ?? 0;
    return el.value;
}

export function openForm({ title, fields, values = {}, submitLabel, onSubmit }) {
    const controls = new Map(fields.map(f => [f, control(f, values[f.name])]));
    for (const [f, el] of controls) {
        if (f.kind !== "presets") continue;
        const target = [...controls].find(([x]) => x.name === f.target)[1];
        wirePresets(f, el, target);
    }
    const error = h("div.alert.alert-secondary.d-none", { role: "alert" });
    const submit = h("button.btn.btn-primary", { type: "submit" }, submitLabel ?? t("save"));
    const wrap = f => {
        const el = controls.get(f);
        if (f.kind === "choice") return h("div.mb-3", {}, el);
        if (f.kind === "presets") return h("div.mb-3", {}, h("div.form-label", {}, f.label), el);
        if (f.kind === "tiles" || f.kind === "multi") return h("div.mb-3", {}, h("div.form-label", {}, f.label), el);
        const label = h(f.kind === "check" ? "label.form-check-label" : "label.form-label", { for: `f-${f.name}` }, f.label);
        return h(f.kind === "check" ? "div.form-check.mb-3" : "div.mb-3", {}, f.kind === "check" ? [el, label] : [label, el]);
    };
    const extra = fields.filter(f => f.extra);
    const more = extra.length > 0 && h("details.mb-3", {}, h("summary", {}, t("more")), h("div.pt-3", {}, extra.map(wrap)));
    const form = h("form", { novalidate: true },
        h("h2.h5.mb-3", {}, title), error, fields.filter(f => !f.extra).map(wrap), more,
        h("div.d-flex.gap-2.justify-content-end", {},
            h("button.btn.btn-outline-secondary", { type: "button", onclick: () => dialog.close() }, t("cancel")), submit));
    const dialog = h("dialog.app-dialog", { onclose: () => dialog.remove() }, form);

    form.addEventListener("submit", async event => {
        event.preventDefault();
        submit.disabled = true;
        try {
            const out = { ...values };
            for (const [f, el] of controls) if (f.kind !== "presets") out[f.name] = read(f, el);
            await onSubmit(out);
            dialog.close();
            toast(t("saved"));
        } catch (e) {
            const field = fields.find(f => f.name === e.field);
            const known = e instanceof ValidationError || e instanceof ActiveSessionError;
            error.textContent = e instanceof ActiveSessionError ? t("busy") : field ? `${t("invalid")}: ${field.label}` : t("failed");
            error.classList.remove("d-none");
            if (field?.extra) more.open = true;
            if (!known) console.error(e);
            submit.disabled = false;
        }
    });

    document.body.append(dialog);
    dialog.showModal();
    // Type straight away when the first field is text; otherwise Enter confirms the defaults.
    const first = form.querySelector(":scope > div.mb-3 .form-control");
    (first ?? submit).focus();
}
