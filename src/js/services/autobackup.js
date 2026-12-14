// Writes the backup to a file the user picked (File System Access API, Chromium).
// The file handle lives in its own database so a restore or wipe never copies it.
import { exportJSON } from "./backup.js";
import { STORES } from "../domain/schema.js";

const done = req => new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
});
async function handles(mode, action) {
    const req = indexedDB.open("notes-backup-file", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("handle");
    const db = await done(req);
    try {
        return await done(action(db.transaction("handle", mode).objectStore("handle")));
    } finally {
        db.close();
    }
}

export const supported = () => "showSaveFilePicker" in globalThis;

export function createAutoBackup(load, onChange = () => {}) {
    let handle = null;
    let timer = 0;
    let queue = Promise.resolve();
    // "off" | "on" | "locked" (the browser wants a click again) | "error"
    let state = "off";
    const set = next => { if (next !== state) { state = next; onChange(); } };

    async function write() {
        if (!handle) return;
        if (await handle.queryPermission({ mode: "readwrite" }) !== "granted") return set("locked");
        const data = await load();
        // Never replace a good backup with an empty database.
        if (STORES.every(s => !data[s].length)) return set("on");
        const stream = await handle.createWritable();
        await stream.write(exportJSON(data));
        await stream.close();
        set("on");
    }
    const flush = () => queue = queue.then(write).catch(e => { console.warn(e); set("error"); });

    return {
        state: () => state,
        flush,
        schedule() {
            if (!handle) return;
            clearTimeout(timer);
            timer = setTimeout(flush, 1000);
        },
        async init() {
            if (!supported()) return;
            handle = await handles("readonly", s => s.get("file")) ?? null;
            if (handle) {
                state = "on";
                await flush();
            }
        },
        async choose() {
            const chosen = await showSaveFilePicker({ suggestedName: "notes-auto-backup.json", types: [{ accept: { "application/json": [".json"] } }] });
            await handles("readwrite", s => s.put(chosen, "file"));
            handle = chosen;
            await flush();
            onChange();
        },
        async unlock() {
            await handle?.requestPermission({ mode: "readwrite" });
            await flush();
        },
        async stop() {
            clearTimeout(timer);
            handle = null;
            await handles("readwrite", s => s.delete("file"));
            set("off");
        }
    };
}
