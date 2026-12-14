// One form per type; the button that opens it decides the type.
import { openForm } from "./form.js";
import { t } from "../i18n.js";
import { today, addDays } from "../domain/dates.js";
import { CATEGORIES, NOTE_KINDS, MAX_MINUTES } from "../domain/schema.js";

const field = (name, extra = {}) => ({ name, label: t(name), ...extra });
const titleField = (extra = {}) => field("title", { required: true, max: 120, ...extra });
// Where a title can be derived, it moves under "more options".
const optionalTitle = () => field("title", { label: `${t("title")} (${t("optional")})`, max: 120, extra: true });
const categoryField = () => field("category", { kind: "tiles", options: CATEGORIES.map(([id, icon]) => [id, t(`cat_${id}`), icon]) });
const noteField = () => field("note", { kind: "textarea", max: 2000, extra: true });
const minutesField = (extra = {}) => field("minutes", { kind: "number", min: 0, max: MAX_MINUTES, extra: true, ...extra });
const quickMinutes = () => field("quickMinutes", { label: t("minutes"), kind: "presets", target: "minutes", options: [2, 10, 25, 50].map(n => [n, t("min", n)]) });
const dateField = (name, extra = {}) => field(name, { kind: "date", extra: true, ...extra });
const quickDate = (target, withNone) => field("quickDate", {
    label: t(target), kind: "presets", target,
    options: [...withNone ? [["", t("noDate")]] : [], [today(), t("today")], [addDays(today(), 1), t("tomorrow")]]
});
const named = (out, fallback) => ({ ...out, title: out.title.trim() || fallback });
const byCategory = out => named(out, t(`cat_${out.category}`));

function open(ctx, titleKey, values, fields, submit, submitLabel) {
    openForm({
        title: submitLabel ? t(titleKey) : `${values.id ? t("edit") : t("add")} · ${t(titleKey)}`, fields, values, submitLabel,
        onSubmit: async out => { await submit(out); await ctx.refresh(); }
    });
}

export function taskForm(ctx, values = {}) {
    const lines = (values.subtasks ?? []).map(s => s.title).join("\n");
    // A new task is for today unless said otherwise.
    open(ctx, "task", { category: "work", minutes: 0, done: false, doneDate: "", plannedDate: values.id ? "" : today(), ...values, lines },
        [titleField(), categoryField(), quickDate("plannedDate", true), dateField("plannedDate"), minutesField(),
            field("lines", { label: t("subtasks"), kind: "textarea", extra: true }), noteField()],
        ({ lines, ...out }) => {
            const before = new Map((values.subtasks ?? []).map(s => [s.title, s.done]));
            const subtasks = lines.split("\n").map(s => s.trim()).filter(Boolean).map(title => ({ title, done: before.get(title) ?? false }));
            return ctx.service.save("tasks", { ...out, subtasks });
        });
}

const sessionDefaults = { title: "", category: "work", minutes: 25, note: "", taskId: "" };

// Two taps: the button, then Enter. Everything else has a default.
export const freeSessionForm = ctx => open(ctx, "freeSession", { ...sessionDefaults },
    [categoryField(), quickMinutes(), optionalTitle(), minutesField(), noteField()],
    out => ctx.service.startSession(byCategory(out)), t("start"));

export const planSessionForm = (ctx, values = {}) => open(ctx, "planSession",
    { ...sessionDefaults, date: today(), time: "", ...values },
    [categoryField(), quickDate("date"), quickMinutes(), optionalTitle(), dateField("date", { required: true }),
        field("time", { kind: "time", extra: true }), minutesField(), noteField()],
    out => ctx.service.planSession(byCategory(out)));

// Finished or active sessions: the recorded time is not editable.
export const editSessionForm = (ctx, session) => open(ctx, "sessions", session, [titleField(), categoryField(), noteField()],
    out => ctx.service.save("sessions", out));

export const templateForm = (ctx, values = {}) => open(ctx, "template", { category: "work", minutes: 25, ...values },
    [titleField(), categoryField(), quickMinutes(), minutesField({ fallback: 25 }), noteField()],
    out => ctx.service.save("templates", out));

export const noteForm = (ctx, values = {}) => open(ctx, "noteItem", { title: "", kind: "idea", date: "", pinned: false, ...values },
    [field("body", { kind: "textarea", rows: 4, max: 20000 }),
        field("kind", { kind: "choice", options: NOTE_KINDS.map(([id, icon]) => [id, t(id), icon]) }),
        optionalTitle(), dateField("date", { label: t("remindDate") })],
    out => ctx.service.save("notes", named(out, out.body.trim().split("\n")[0].slice(0, 120) || t(out.kind))));

export const habitForm = (ctx, values = {}) => open(ctx, "habit",
    { category: "health", days: [], target: 1, cue: "", twoMinute: "", active: true, ...values },
    [titleField(), categoryField(),
        field("twoMinute", { max: 200, extra: true }), field("cue", { max: 200, extra: true }),
        field("days", { kind: "multi", extra: true, options: [0, 1, 2, 3, 4, 5, 6].map(d => [d, t(`d${d}`)]) }),
        field("target", { kind: "number", min: 1, fallback: 1, extra: true })],
    out => ctx.service.save("habits", out));

export const editItem = onclick => ({ label: t("edit"), icon: "✎", onclick });
export const removeItem = (ctx, store, id) => ({
    label: t("remove"), icon: "✕",
    onclick: () => confirm(t("confirmRemove")) && ctx.run(() => ctx.service.remove(store, id))
});
