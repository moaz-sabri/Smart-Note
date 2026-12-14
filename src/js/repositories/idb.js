// IndexedDB adapter. Interface: all(store), commit(ops). A commit is atomic.
import { STORES } from "../domain/schema.js";

const done = req => new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
});

// Schema changes: add a step; never edit a shipped step.
const STEPS = [
    db => [...STORES, "settings"].forEach(s => db.createObjectStore(s, { keyPath: "id" })),
    // 2: optional account sync — pending changes ("outbox") and the sync state ("sync").
    db => ["outbox", "sync"].forEach(s => db.createObjectStore(s, { keyPath: "id" }))
];

export async function openIdb(name = "p005") {
    const req = indexedDB.open(name, STEPS.length);
    req.onupgradeneeded = e => STEPS.slice(e.oldVersion).forEach(step => step(req.result));
    const db = await done(req);
    db.onversionchange = () => db.close();
    return {
        all: store => done(db.transaction(store).objectStore(store).getAll()),
        commit: ops => new Promise((resolve, reject) => {
            if (!ops.length) return resolve();
            const tx = db.transaction([...new Set(ops.map(o => o.store))], "readwrite");
            tx.oncomplete = () => resolve();
            tx.onabort = tx.onerror = () => reject(tx.error);
            for (const { store, put, remove, clear } of ops) {
                const s = tx.objectStore(store);
                if (clear) s.clear();
                else if (put) s.put(put);
                else s.delete(remove);
            }
        })
    };
}
