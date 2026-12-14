import { t } from "../../i18n.js";
import { today as now } from "../../domain/dates.js";
import { isActive } from "../../domain/sessions.js";
import { dueOn } from "../../domain/habits.js";
import { card, list, actions, action } from "../components.js";
import { taskRow, sessionRow, habitRow, noteRow, activeCard } from "../rows.js";
import { freeSessionForm, taskForm, noteForm } from "../forms.js";

export function today(ctx) {
    const { data } = ctx;
    const date = now();
    const active = data.sessions.find(isActive);
    const tasks = data.tasks.filter(x => !x.done && x.plannedDate && x.plannedDate <= date || x.done && x.doneDate === date);
    const sessions = data.sessions.filter(s => s.status === "planned" && s.date <= date);
    const habits = data.habits.filter(x => dueOn(x, date));
    const notes = data.notes.filter(x => x.date && x.date <= date);
    return [
        actions(
            !active && action(`▶ ${t("shortSession")}`, t("freeSession"), () => freeSessionForm(ctx), "primary"),
            action(`+ ${t("task")}`, `${t("add")} ${t("task")}`, () => taskForm(ctx)),
            action(`+ ${t("noteItem")}`, `${t("add")} ${t("noteItem")}`, () => noteForm(ctx))),
        active && activeCard(ctx, active),
        sessions.length > 0 && card(t("todaySessions"), list(sessions.map(s => sessionRow(ctx, s)))),
        card(t("todayTasks"), list(tasks.map(x => taskRow(ctx, x)))),
        card(t("todayHabits"), list(habits.map(x => habitRow(ctx, x)))),
        notes.length > 0 && card(t("comeBack"), list(notes.map(x => noteRow(ctx, x))))
    ];
}
