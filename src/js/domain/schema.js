// One schema per store. Every write and every restore goes through clean(),
// so unknown fields and invalid values never reach storage.
import { isDate } from "./dates.js";

export class ValidationError extends Error {
    constructor(field) { super(`invalid:${field}`); this.field = field; }
}

export const CATEGORIES = [["work", "💼"], ["study", "🎓"], ["personal", "🏠"], ["health", "🏃"], ["other", "📌"]];
export const NOTE_KINDS = [["idea", "💡"], ["reference", "📚"], ["later", "🔖"]];
export const SESSION_STATUS = ["planned", "running", "paused", "done"];
export const MAX_MINUTES = 1440;

const text = (max, required = false) => v => {
    const s = String(v ?? "").trim();
    return s.length > max || (required && !s) ? undefined : s;
};
const int = (min, max) => v => Number.isInteger(v) && v >= min && v <= max ? v : undefined;
const optionalDate = v => !v ? "" : isDate(v) ? v : undefined;
const date = v => isDate(v) ? v : undefined;
const time = v => !v ? "" : /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : undefined;
const oneOf = values => v => values.includes(v) ? v : undefined;
const bool = v => Boolean(v);
const stamp = int(0, 8.64e15);
const category = oneOf(CATEGORIES.map(c => c[0]));
const ref = text(64);

const list = (max, item) => v => {
    if (v == null) return [];
    if (!Array.isArray(v) || v.length > max) return undefined;
    const out = v.map(item);
    return out.includes(undefined) ? undefined : out;
};
const subtask = v => {
    const title = text(120, true)(v?.title);
    return title === undefined ? undefined : { title, done: Boolean(v.done) };
};
const segment = v => Array.isArray(v) && stamp(v[0]) !== undefined && (v[1] === null || (stamp(v[1]) !== undefined && v[1] >= v[0]))
    ? [v[0], v[1]] : undefined;

export const SCHEMAS = {
    tasks: {
        title: text(120, true), category, minutes: int(0, MAX_MINUTES), plannedDate: optionalDate,
        note: text(2000), subtasks: list(20, subtask), done: bool, doneDate: optionalDate, createdAt: stamp
    },
    sessions: {
        title: text(120, true), category, minutes: int(0, MAX_MINUTES), taskId: ref, date, time,
        status: oneOf(SESSION_STATUS), segments: list(500, segment), note: text(2000)
    },
    templates: { title: text(120, true), category, minutes: int(1, MAX_MINUTES), note: text(2000) },
    notes: {
        title: text(120, true), kind: oneOf(NOTE_KINDS.map(k => k[0])), body: text(20000), date: optionalDate,
        pinned: bool, createdAt: stamp
    },
    habits: {
        title: text(120, true), category, days: list(7, int(0, 6)), target: int(1, 100),
        cue: text(200), twoMinute: text(200), active: bool, createdAt: stamp
    },
    habitLogs: { habitId: text(64, true), date, count: int(0, 1000) }
};

export const STORES = Object.keys(SCHEMAS);

// getRandomValues works on plain HTTP; randomUUID does not.
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");

export function clean(store, input) {
    const id = String(input.id || newId());
    if (id.length > 100) throw new ValidationError("id");
    const out = { id };
    for (const [field, check] of Object.entries(SCHEMAS[store])) {
        const value = check(input[field]);
        if (value === undefined) throw new ValidationError(field);
        out[field] = value;
    }
    return out;
}

export const DEFAULT_SETTINGS = { lang: "ar", theme: "auto", lastBackup: "" };

export function cleanSettings(input = {}) {
    return {
        lang: input.lang === "en" ? "en" : "ar",
        theme: ["auto", "light", "dark"].includes(input.theme) ? input.theme : "auto",
        lastBackup: isDate(input.lastBackup) ? input.lastBackup : ""
    };
}
