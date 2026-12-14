import { addDays, weekday } from "./dates.js";

// No days selected means every day.
export const dueOn = (habit, date) => habit.active && (!habit.days.length || habit.days.includes(weekday(date)));
export const logId = (habitId, date) => `${habitId}@${date}`;
export const countOn = (habit, logs, date) => logs.find(l => l.id === logId(habit.id, date))?.count ?? 0;

// Consecutive scheduled days that reached the target. An unfinished today does not break it.
export function streak(habit, logs, today) {
    const done = new Set(logs.filter(l => l.habitId === habit.id && l.count >= habit.target).map(l => l.date));
    if (!done.size) return 0;
    const first = [...done].sort()[0];
    let total = 0;
    for (let date = today; date >= first; date = addDays(date, -1)) {
        if (done.has(date)) total++;
        else if (date !== today && (!habit.days.length || habit.days.includes(weekday(date)))) break;
    }
    return total;
}
