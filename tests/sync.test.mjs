// Optional account sync, against an in-memory stand-in for POST /api/sync (same rules as SyncService).
import test from "node:test";
import assert from "node:assert/strict";
import { openMemory } from "../src/js/repositories/memory.js";
import { tracked, createSync, CLAIM_AT } from "../src/js/foundation/sync.js";
import { STORES, clean } from "../src/js/domain/schema.js";

function server({ limit = Infinity } = {}) {
    const rows = new Map();
    let seq = 0;
    const live = () => [...rows.values()].filter(r => r.data).length;
    const api = async (path, { since, changes }) => {
        const conflicts = [];
        const rejected = [];
        for (const c of changes) {
            const k = `${c.store}/${c.id}`;
            const old = rows.get(k);
            if (old && old.at > c.at) { conflicts.push(old); continue; }
            if (!c.data && !old?.data) continue;
            if (c.data && !old?.data && live() >= limit) { rejected.push(k); continue; }
            rows.set(k, { store: c.store, id: c.id, data: c.data, at: c.at, seq: ++seq });
        }
        const page = [...rows.values()].filter(r => r.seq > since).sort((a, b) => a.seq - b.seq);
        return { changes: page, conflicts, rejected, cursor: page.at(-1)?.seq ?? since, more: false };
    };
    return { rows, api };
}

function device(api, time = { now: 1000 }) {
    const store = openMemory();
    const db = tracked(store, { stores: STORES, now: () => time.now });
    return { store, db, sync: createSync({ store, api, stores: STORES, clean }), time };
}

const note = (id, title) => ({ id, title, kind: "idea", body: "", date: "", pinned: false, createdAt: 1 });

test("changes are noted in the outbox in the same commit, also without an account", async () => {
    const { store, db, sync } = device(server().api);
    await db.commit([{ store: "notes", put: note("n1", "A") }, { store: "settings", put: { id: "app" } }]);
    assert.deepEqual((await store.all("outbox")).map(o => o.id), ["notes/n1"]);
    assert.equal(await sync.sync(), null, "no account: nothing is sent");
});

test("first sign-in merges local data into the account and pulls the account's data", async () => {
    const srv = server();
    const a = device(srv.api);
    const b = device(srv.api);
    await a.db.commit([{ store: "notes", put: note("n1", "from A") }]);
    await a.sync.adopt("7");
    await a.sync.sync();
    await b.store.commit([{ store: "notes", put: note("n2", "B before the feature") }]);   // no outbox entry
    assert.equal(await b.sync.adopt("7"), "merged");
    await b.sync.sync();
    assert.deepEqual((await b.store.all("notes")).map(n => n.id).sort(), ["n1", "n2"]);
    await a.sync.sync();
    assert.deepEqual((await a.store.all("notes")).map(n => n.id).sort(), ["n1", "n2"]);
    assert.equal(await a.sync.pending(), 0);
});

test("claimed records never overwrite the account; the latest edit wins", async () => {
    const srv = server();
    const a = device(srv.api, { now: 5000 });
    await a.db.commit([{ store: "notes", put: note("n1", "new") }]);
    await a.sync.adopt("7");
    await a.sync.sync();
    const b = device(srv.api);
    await b.store.commit([{ store: "notes", put: note("n1", "stale copy") }]);
    await b.sync.adopt("7");
    await b.sync.sync();
    assert.equal(srv.rows.get("notes/n1").at, 5000);
    assert.equal((await b.store.all("notes"))[0].title, "new", "the server copy replaced the stale claim");
    assert.equal(CLAIM_AT, 1);
});

test("deletes reach other devices", async () => {
    const srv = server();
    const a = device(srv.api);
    const b = device(srv.api);
    await a.sync.adopt("7");
    await b.sync.adopt("7");
    await a.db.commit([{ store: "notes", put: note("n1", "x") }]);
    await a.sync.sync();
    await b.sync.sync();
    a.time.now = 2000;
    await a.db.commit([{ store: "notes", remove: "n1" }]);
    await a.sync.sync();
    await b.sync.sync();
    assert.equal((await b.store.all("notes")).length, 0);
});

test("a local edit made during a sync is not overwritten by the reply", async () => {
    const srv = server();
    const a = device(srv.api);
    let edit;
    const slow = async (path, body) => { await edit?.(); return srv.api(path, body); };
    const b = device(slow, { now: 3000 });
    await a.sync.adopt("7");
    await a.db.commit([{ store: "notes", put: note("n1", "v1") }]);
    await a.sync.sync();
    await b.sync.adopt("7");
    edit = async () => { edit = null; await b.db.commit([{ store: "notes", put: note("n1", "edited meanwhile") }]); };
    await b.sync.sync();
    assert.equal((await b.store.all("notes"))[0].title, "edited meanwhile");
    assert.equal(await b.sync.pending(), 1, "the new edit waits for the next sync");
});

test("records over the plan limit stay on the device and are reported", async () => {
    const srv = server({ limit: 1 });
    const a = device(srv.api);
    await a.db.commit([{ store: "notes", put: note("n1", "a") }, { store: "notes", put: note("n2", "b") }]);
    await a.sync.adopt("7");
    const result = await a.sync.sync();
    assert.equal(result.rejected.length, 1);
    assert.equal((await a.store.all("notes")).length, 2);
});

test("another account's data leaves the device; signing out keeps the data", async () => {
    const srv = server();
    const a = device(srv.api);
    await a.sync.adopt("7");
    await a.db.commit([{ store: "notes", put: note("n1", "of 7") }]);
    await a.sync.sync();
    await a.sync.release();
    assert.equal((await a.store.all("notes")).length, 1, "kept after sign-out");
    assert.equal(await a.sync.adopt("7"), "merged", "same account again: merged");
    assert.equal(await a.sync.adopt("8"), "replaced");
    assert.equal((await a.store.all("notes")).length, 0);
});

test("a restore (clear + puts) notes removals for records that are gone", async () => {
    const { store, db } = device(server().api);
    await db.commit([{ store: "notes", put: note("n1", "a") }]);
    await store.commit([{ store: "outbox", clear: true }]);
    await db.commit([{ store: "notes", clear: true }, { store: "notes", put: note("n2", "b") }]);
    assert.deepEqual((await store.all("outbox")).map(o => o.id).sort(), ["notes/n1", "notes/n2"]);
});
