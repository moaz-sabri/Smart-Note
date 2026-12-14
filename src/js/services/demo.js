// Random sample data for trying the app. Added next to existing records; never an active session.
import { clean, newId } from "../domain/schema.js";
import { addDays, fromISO, toISO } from "../domain/dates.js";
import { logId } from "../domain/habits.js";

// [category, Arabic, English]
const WORK = [["work", "مراجعة البريد", "Clear the inbox"], ["work", "كتابة التقرير", "Write the report"], ["study", "قراءة فصل", "Read a chapter"],
    ["study", "درس لغة", "Language lesson"], ["personal", "ترتيب المكتب", "Tidy the desk"], ["health", "تمارين إطالة", "Stretching"]];
const NOTES = [["idea", "فكرة لمشروع صغير", "Idea for a small project"], ["reference", "ملخص كتاب العادات", "Habits book summary"], ["later", "مقال للقراءة", "Article to read"]];
const HABITS = [["health", "المشي", "Walk", "بعد الغداء", "After lunch"], ["study", "القراءة", "Reading", "قبل النوم", "Before bed"], ["personal", "تخطيط الغد", "Plan tomorrow", "آخر العمل", "End of work"]];

export function demoOps({ lang = "ar", random = Math.random, now = Date.now() } = {}) {
    const ops = [];
    const L = lang === "en" ? 1 : 0;
    const today = toISO(new Date(now));
    const int = (min, max) => min + Math.floor(random() * (max - min + 1));
    const pick = list => list[Math.floor(random() * list.length)];
    const add = (store, record) => {
        const saved = clean(store, { createdAt: now, ...record });
        ops.push({ store, put: saved });
        return saved;
    };

    WORK.forEach(([category, ...title], i) => {
        const done = i > 3;
        add("tasks", { title: title[L], category, minutes: pick([10, 25, 50]), plannedDate: addDays(today, done ? -1 : int(0, 2)), note: "", subtasks: [], done, doneDate: done ? addDays(today, -1) : "" });
    });
    for (let back = 13; back >= 1; back--) {
        const date = addDays(today, -back);
        for (let n = int(0, 2); n > 0; n--) {
            const [category, ...title] = pick(WORK);
            const minutes = pick([10, 25, 50]);
            const from = fromISO(date).getTime() + int(8, 20) * 3_600_000;
            add("sessions", { title: title[L], category, minutes, taskId: "", date, time: new Date(from).toTimeString().slice(0, 5), status: "done", segments: [[from, from + int(2, minutes) * 60_000]], note: "" });
        }
    }
    add("sessions", { title: WORK[1][1 + L], category: "work", minutes: 25, taskId: "", date: addDays(today, 1), time: "09:00", status: "planned", segments: [], note: "" });
    [["تركيز عميق", "Deep focus", "work", 50], ["دقيقتان للبدء", "Two minutes to start", "personal", 2]].forEach(([ar, en, category, minutes]) =>
        add("templates", { title: [ar, en][L], category, minutes, note: "" }));
    NOTES.forEach(([kind, ...title], i) => add("notes", { title: title[L], kind, body: "", date: i === 2 ? today : "", pinned: i === 0 }));
    for (const [category, ar, en, cueAr, cueEn] of HABITS) {
        const habit = add("habits", { id: newId(), title: [ar, en][L], category, days: [], target: 1, cue: [cueAr, cueEn][L], twoMinute: "", active: true, createdAt: now - 14 * 86_400_000 });
        for (let back = 13; back >= 1; back--) {
            if (random() > 0.7) continue;
            const date = addDays(today, -back);
            add("habitLogs", { id: logId(habit.id, date), habitId: habit.id, date, count: 1 });
        }
    }
    return ops;
}
