// Backup = plain JSON. Restore validates everything first, then replaces atomically.
import { clean, cleanSettings, STORES } from "../domain/schema.js";
import { isActive } from "../domain/sessions.js";
import { logId } from "../domain/habits.js";

export const exportJSON = data => JSON.stringify(
    { app: "notes", version: 2, exportedAt: new Date().toISOString(), ...data }, null, 2);

export async function importJSON(db, text) {
    const file = JSON.parse(text);
    if (file?.app !== "notes" || file.version !== 2) throw new Error("invalid backup");
    const data = {};
    for (const store of STORES) {
        if (!Array.isArray(file[store])) throw new Error("invalid backup");
        data[store] = file[store].map(r => clean(store, r));
        if (new Set(data[store].map(r => r.id)).size !== data[store].length) throw new Error("duplicate id");
    }
    const habits = new Set(data.habits.map(h => h.id));
    if (data.habitLogs.some(l => !habits.has(l.habitId) || l.id !== logId(l.habitId, l.date))) throw new Error("orphan log");
    if (data.sessions.filter(isActive).length > 1) throw new Error("two active sessions");

    const ops = [...STORES, "settings"].map(store => ({ store, clear: true }));
    for (const store of STORES) ops.push(...data[store].map(put => ({ store, put })));
    ops.push({ store: "settings", put: { ...cleanSettings(file.settings), id: "app" } });
    await db.commit(ops);
}
