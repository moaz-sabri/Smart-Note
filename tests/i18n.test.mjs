import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { TOPICS, FAQ } from "../src/js/ui/help-topics.js";
import { CATEGORIES, NOTE_KINDS, SESSION_STATUS } from "../src/js/domain/schema.js";

const ar = JSON.parse(await readFile("src/i18n/ar.json", "utf8"));
const en = JSON.parse(await readFile("src/i18n/en.json", "utf8"));

test("Arabic and English have the same keys, none empty", () => {
    assert.deepEqual(Object.keys(ar).sort(), Object.keys(en).sort());
    for (const k of Object.keys(en)) assert.ok(ar[k].trim() && en[k].trim(), k);
});

test("every used key exists", async () => {
    const keys = [
        ...CATEGORIES.map(c => `cat_${c[0]}`), ...NOTE_KINDS.map(k => k[0]), ...SESSION_STATUS,
        ...["off", "on", "locked", "error", "unsupported"].map(s => `auto_${s}`),
        ...[0, 1, 2, 3, 4, 5, 6].map(d => `d${d}`)
    ];
    for (const name of await readdir("src/js", { recursive: true })) {
        if (!name.endsWith(".js")) continue;
        const code = await readFile(`src/js/${name}`, "utf8");
        keys.push(...[...code.matchAll(/\bt\("([A-Za-z0-9_.]+)"/g)].map(m => m[1]));
        keys.push(...[...code.matchAll(/\bfield\("([A-Za-z]+)"(?!, \{\s*label)/g)].map(m => m[1]).filter(k => !["lines", "quickMinutes", "quickDate"].includes(k)));
    }
    for (const key of keys) assert.ok(en[key], key);
});

test("guide topics are complete and every tip points to one", async () => {
    const keys = [...TOPICS.flatMap(x => [x.title, x.tip, ...x.steps]), ...FAQ.flat()];
    for (const k of keys) assert.ok(en[k] && ar[k], k);
    const ids = new Set(TOPICS.map(x => x.id));
    const main = await readFile("src/js/main.js", "utf8");
    const tips = main.match(/const TIPS = \{(.*)\}/)[1];
    for (const [, id] of tips.matchAll(/"([a-z]+)"/g)) assert.ok(ids.has(id), id);
});
