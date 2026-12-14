// Use cases. Linked changes are committed in one atomic operation.
import { clean, cleanSettings, STORES } from "../domain/schema.js";
import * as session from "../domain/sessions.js";
import { logId } from "../domain/habits.js";
import { toISO } from "../domain/dates.js";

export class ActiveSessionError extends Error {}

export function createService(db, now = Date.now) {
    const today = () => toISO(new Date(now()));
    const clock = () => new Date(now()).toTimeString().slice(0, 5);
    const get = async (store, id) => (await db.all(store)).find(x => x.id === id);
    const put = (store, record) => ({ store, put: clean(store, record) });
    const save = async (store, record) => {
        const op = put(store, { createdAt: now(), ...record });
        await db.commit([op]);
        return op.put;
    };
    const assertIdle = async except => {
        if ((await db.all("sessions")).some(s => s.id !== except && session.isActive(s))) throw new ActiveSessionError();
    };

    return {
        async load() {
            const data = Object.fromEntries(await Promise.all(STORES.map(async s => [s, await db.all(s)])));
            data.settings = cleanSettings((await db.all("settings"))[0]);
            return data;
        },
        saveSettings: async patch => {
            const current = cleanSettings((await db.all("settings"))[0]);
            await db.commit([{ store: "settings", put: { ...cleanSettings({ ...current, ...patch }), id: "app" } }]);
        },
        save,

        async remove(store, id) {
            const ops = [{ store, remove: id }];
            if (store === "tasks") {
                for (const s of await db.all("sessions")) if (s.taskId === id) ops.push(put("sessions", { ...s, taskId: "" }));
            }
            if (store === "habits") {
                for (const l of await db.all("habitLogs")) if (l.habitId === id) ops.push({ store: "habitLogs", remove: l.id });
            }
            await db.commit(ops);
        },

        async setTaskDone(id, done) {
            const task = await get("tasks", id);
            await db.commit([put("tasks", { ...task, done, doneDate: done ? today() : "" })]);
        },
        async toggleSubtask(id, index) {
            const task = await get("tasks", id);
            const subtasks = task.subtasks.map((s, i) => i === index ? { ...s, done: !s.done } : s);
            await db.commit([put("tasks", { ...task, subtasks })]);
        },

        // from: a task, a template or form values. Starts the clock immediately.
        async startSession(from) {
            await assertIdle();
            const record = {
                title: from.title, category: from.category, minutes: from.minutes ?? 0, taskId: from.taskId ?? "",
                note: from.note ?? "", date: today(), time: clock(), status: "planned", segments: []
            };
            return save("sessions", session.start(record, now()));
        },
        planSession: values => save("sessions", { ...values, status: "planned", segments: [] }),
        async resumeSession(id) {
            await assertIdle(id);
            const current = await get("sessions", id);
            if (current.status === "running" || current.status === "done") return;
            // A planned session is recorded on the day it actually happens.
            const when = current.status === "planned" ? { date: today(), time: clock() } : {};
            await db.commit([put("sessions", session.start({ ...current, ...when }, now()))]);
        },
        async pauseSession(id) {
            await db.commit([put("sessions", session.pause(await get("sessions", id), now()))]);
        },
        async finishSession(id, { completeTask = false } = {}) {
            const current = await get("sessions", id);
            const ops = [put("sessions", session.finish(current, now()))];
            const task = completeTask && current.taskId && await get("tasks", current.taskId);
            if (task) ops.push(put("tasks", { ...task, done: true, doneDate: today() }));
            await db.commit(ops);
        },

        async logHabit(habitId, date, delta) {
            const id = logId(habitId, date);
            const count = Math.max(0, Math.min(1000, ((await get("habitLogs", id))?.count ?? 0) + delta));
            await db.commit([count ? put("habitLogs", { id, habitId, date, count }) : { store: "habitLogs", remove: id }]);
        }
    };
}
