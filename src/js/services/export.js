// CSV export. Cells that a spreadsheet would run as a formula are neutralised.
import { elapsedMs } from "../domain/sessions.js";

export function csvCell(value) {
    const s = String(value ?? "");
    return `"${(/^\s*[=+\-@]|^[\t\r\n]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
}

export function exportCSV({ tasks, sessions, notes, habits, habitLogs }) {
    const rows = [
        ...tasks.map(x => ["task", x.plannedDate, x.title, x.category, x.minutes, x.done ? "done" : "open", x.note]),
        ...sessions.map(x => ["session", x.date, x.title, x.category, Math.round(elapsedMs(x, Date.now()) / 60000), x.status, x.note]),
        ...notes.map(x => ["note", x.date, x.title, x.kind, "", "", x.body]),
        ...habitLogs.map(x => {
            const habit = habits.find(h => h.id === x.habitId);
            return ["habit", x.date, habit?.title, habit?.category, "", x.count, ""];
        })
    ];
    // The BOM makes spreadsheet apps read Arabic correctly.
    return "﻿" + [["type", "date", "title", "category", "minutes", "status", "note"], ...rows]
        .map(r => r.map(csvCell).join(",")).join("\r\n");
}
