import { lastDays, toISO } from "./dates.js";
import { elapsedMs } from "./sessions.js";
import { countOn, dueOn } from "./habits.js";

export function report(data, today, days = 7) {
    const range = lastDays(days, today);
    const sessions = data.sessions.filter(s => s.status === "done" && s.date >= range[0] && s.date <= today);
    const minutes = list => Math.round(list.reduce((sum, s) => sum + elapsedMs(s, 0), 0) / 60000);
    const byCategory = new Map();
    for (const s of sessions) byCategory.set(s.category, [...byCategory.get(s.category) ?? [], s]);

    let due = 0;
    let met = 0;
    for (const habit of data.habits) {
        const since = toISO(new Date(habit.createdAt));
        for (const date of range) {
            const count = countOn(habit, data.habitLogs, date);
            // Days before the habit existed count only when something was logged.
            if (!dueOn(habit, date) || (date < since && !count)) continue;
            due++;
            if (count >= habit.target) met++;
        }
    }
    return {
        minutes: minutes(sessions),
        sessions: sessions.length,
        tasksDone: data.tasks.filter(x => x.done && x.doneDate >= range[0] && x.doneDate <= today).length,
        habitRate: due ? Math.round(met / due * 100) : null,
        perDay: range.map(date => [date, minutes(sessions.filter(s => s.date === date))]),
        byCategory: [...byCategory].map(([id, list]) => [id, minutes(list)]).sort((a, b) => b[1] - a[1])
    };
}
