// Rows shared by the Today page and each section.
import { h } from "../foundation/ui/dom.js";
import { t } from "../i18n.js";
import { today } from "../domain/dates.js";
import { elapsedMs, clock } from "../domain/sessions.js";
import { countOn, streak } from "../domain/habits.js";
import { NOTE_KINDS } from "../domain/schema.js";
import { row, button, buttons, card, bar, meta, dateText, categoryIcon } from "./components.js";
import { menu } from "./menu.js";
import { taskForm, noteForm, habitForm, planSessionForm, editSessionForm, editItem, removeItem } from "./forms.js";

export function taskRow(ctx, task) {
    const { service, run } = ctx;
    const begin = minutes => run(async () => {
        await service.startSession({ ...task, id: undefined, note: "", taskId: task.id, minutes });
        location.hash = "sessions";
    });
    const late = !task.done && task.plannedDate && task.plannedDate < today();
    return row({
        lead: task.done ? "✓" : categoryIcon(task.category), strong: task.done, late, struck: task.done, title: task.title,
        subtitle: meta(late && `⚠︎ ${t("overdue")}`, task.plannedDate && dateText(task.plannedDate), task.minutes && t("min", task.minutes), task.note),
        extra: task.subtasks.length > 0 && h("div.mt-1", {}, task.subtasks.map((s, i) => h("label.form-check.small", {},
            h("input.form-check-input", { type: "checkbox", checked: s.done, onchange: () => run(() => service.toggleSubtask(task.id, i)) }),
            h("span.form-check-label", { class: s.done && "is-struck", dir: "auto" }, s.title)))),
        actions: menu([
            { label: task.done ? t("reopen") : t("markDone"), icon: "✓", onclick: () => run(() => service.setTaskDone(task.id, !task.done)) },
            !task.done && { label: t("startSession"), icon: "▶", onclick: () => begin(task.minutes || 25) },
            !task.done && { label: t("twoMinutes"), icon: "②", onclick: () => begin(2) },
            !task.done && { label: t("planSession"), icon: "◷", onclick: () => planSessionForm(ctx, { title: task.title, category: task.category, minutes: task.minutes || 25, taskId: task.id }) },
            editItem(() => taskForm(ctx, task)), removeItem(ctx, "tasks", task.id)
        ])
    });
}

export function sessionRow(ctx, s) {
    const planned = s.status === "planned";
    return row({
        lead: categoryIcon(s.category), title: s.title,
        subtitle: meta(dateText(s.date), s.time, planned && s.minutes && t("min", s.minutes), s.note),
        end: !planned && h("bdi", { dir: "ltr" }, clock(elapsedMs(s, Date.now()))),
        actions: menu([
            planned && { label: t("start"), icon: "▶", onclick: () => ctx.run(() => ctx.service.resumeSession(s.id)) },
            editItem(() => planned ? planSessionForm(ctx, s) : editSessionForm(ctx, s)),
            removeItem(ctx, "sessions", s.id)
        ])
    });
}

// The running or paused session, with a live clock.
export function activeCard(ctx, s) {
    const { service, run } = ctx;
    const spent = elapsedMs(s, Date.now());
    const task = ctx.data.tasks.find(x => x.id === s.taskId && !x.done);
    return card(t(s.status),
        h("div.d-flex.justify-content-between.gap-2", {},
            h("strong.text-break", { dir: "auto" }, `${categoryIcon(s.category)} ${s.title}`),
            menu([editItem(() => editSessionForm(ctx, s)), removeItem(ctx, "sessions", s.id)])),
        h("div.timer", { dir: "ltr", "data-clock": s.id, role: "timer" }, clock(spent)),
        s.minutes > 0 && h("div.mb-3", {}, bar(spent / (s.minutes * 60000), t("minutes")), h("small.text-body-secondary", {}, t("min", s.minutes))),
        buttons(
            s.status === "running"
                ? button(`❚❚ ${t("pause")}`, () => run(() => service.pauseSession(s.id)))
                : button(`▶ ${t("resume")}`, () => run(() => service.resumeSession(s.id))),
            button(`■ ${t("finish")}`, () => run(() => service.finishSession(s.id)), "primary"),
            task && button(`✓ ${t("finishTask")}`, () => run(() => service.finishSession(s.id, { completeTask: true })))));
}

export function habitRow(ctx, habit) {
    const { data, service, run } = ctx;
    const count = countOn(habit, data.habitLogs, today());
    const met = count >= habit.target;
    const days = streak(habit, data.habitLogs, today());
    return row({
        lead: met ? "✓" : categoryIcon(habit.category), strong: met, title: habit.title,
        subtitle: meta(!habit.active && t("inactive"), days && t("streak", days), habit.cue, habit.twoMinute && `② ${habit.twoMinute}`),
        end: habit.active && button(`+ ${count}/${habit.target}`, () => run(() => service.logHabit(habit.id, today(), 1)), met ? "primary" : "outline-primary", { "aria-label": `${t("didIt")}: ${habit.title}` }),
        actions: menu([
            count > 0 && { label: t("undo"), icon: "↶", onclick: () => run(() => service.logHabit(habit.id, today(), -1)) },
            { label: habit.active ? t("pauseHabit") : t("resumeHabit"), icon: habit.active ? "❚❚" : "▶", onclick: () => run(() => service.save("habits", { ...habit, active: !habit.active })) },
            editItem(() => habitForm(ctx, habit)), removeItem(ctx, "habits", habit.id)
        ])
    });
}

export function noteRow(ctx, note) {
    return row({
        lead: NOTE_KINDS.find(k => k[0] === note.kind)[1], strong: note.pinned, title: note.title,
        subtitle: meta(note.pinned && "📍", t(note.kind), note.date && dateText(note.date)),
        extra: note.body && h("div.note-body", { dir: "auto" }, note.body),
        actions: menu([
            { label: note.pinned ? t("unpin") : t("pin"), icon: "📍", onclick: () => ctx.run(() => ctx.service.save("notes", { ...note, pinned: !note.pinned })) },
            { label: t("toTask"), icon: "✓", onclick: () => taskForm(ctx, { title: note.title, note: note.body.slice(0, 2000) }) },
            editItem(() => noteForm(ctx, note)), removeItem(ctx, "notes", note.id)
        ])
    });
}
