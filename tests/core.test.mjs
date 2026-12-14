import test from "node:test";
import assert from "node:assert/strict";
import { openMemory } from "../src/js/repositories/memory.js";
import { createService, ActiveSessionError } from "../src/js/services/app.js";
import { exportJSON, importJSON } from "../src/js/services/backup.js";
import { clean, ValidationError } from "../src/js/domain/schema.js";
import { elapsedMs, clock } from "../src/js/domain/sessions.js";
import { streak } from "../src/js/domain/habits.js";
import { report } from "../src/js/domain/reports.js";
import { toISO } from "../src/js/domain/dates.js";
import { demoOps } from "../src/js/services/demo.js";
import { csvCell, exportCSV } from "../src/js/services/export.js";

const START = new Date(2026, 10, 30, 12, 0).getTime();
function setup() {
    let time = START;
    const db = openMemory();
    return { db, service: createService(db, () => time), advance: ms => { time += ms; } };
}
const task = { title: "Read", category: "study", minutes: 10, plannedDate: "", note: "", subtasks: [], done: false, doneDate: "" };

test("schema rejects bad values and drops unknown fields", () => {
    assert.throws(() => clean("tasks", { ...task, title: " ", createdAt: 1 }), ValidationError);
    assert.throws(() => clean("tasks", { ...task, plannedDate: "2026-02-30", createdAt: 1 }), ValidationError);
    assert.equal("evil" in clean("tasks", { ...task, createdAt: 1, evil: 1 }), false);
});

test("pause is excluded from elapsed time; only one active session", async () => {
    const { service, advance } = setup();
    const t = await service.save("tasks", task);
    const s = await service.startSession({ ...t, id: undefined, taskId: t.id });
    await assert.rejects(service.startSession({ title: "x", category: "work" }), ActiveSessionError);
    advance(60_000);
    await service.pauseSession(s.id);
    advance(600_000);
    await service.resumeSession(s.id);
    advance(30_000);
    await service.finishSession(s.id, { completeTask: true });
    const data = await service.load();
    assert.equal(elapsedMs(data.sessions[0], 0), 90_000);
    assert.equal(data.tasks[0].done, true);
    assert.equal(report(data, toISO(new Date(START))).minutes, 2);
    assert.equal(clock(3_661_000), "1:01:01");
});

test("removing a task unlinks sessions; removing a habit removes its logs", async () => {
    const { service } = setup();
    const t = await service.save("tasks", task);
    await service.planSession({ title: "p", category: "work", minutes: 5, taskId: t.id, date: "2026-12-01", time: "", note: "" });
    const h = await service.save("habits", { title: "Walk", category: "health", days: [], target: 2, cue: "", twoMinute: "", active: true });
    await service.logHabit(h.id, "2026-11-30", 1);
    await service.remove("tasks", t.id);
    await service.remove("habits", h.id);
    const data = await service.load();
    assert.equal(data.sessions[0].taskId, "");
    assert.equal(data.habitLogs.length, 0);
});

test("streak skips unscheduled days and tolerates an unfinished today", () => {
    // 2026-11-30 is a Monday; the habit runs Mondays and Fridays.
    const habit = { id: "h", target: 1, days: [1, 5] };
    const log = date => ({ habitId: "h", date, count: 1 });
    assert.equal(streak(habit, [log("2026-11-27"), log("2026-11-23")], "2026-11-30"), 2);
    assert.equal(streak(habit, [log("2026-11-23")], "2026-11-30"), 0);
});

test("backup round-trips; an invalid file changes nothing", async () => {
    const { db, service } = setup();
    await service.save("tasks", task);
    const text = exportJSON(await service.load());
    const other = openMemory();
    await importJSON(other, text);
    assert.deepEqual(await other.all("tasks"), await db.all("tasks"));
    const broken = JSON.parse(text);
    broken.tasks.push({ title: "" });
    await assert.rejects(importJSON(other, JSON.stringify(broken)));
    await assert.rejects(importJSON(other, '{"app":"task-timer"}'));
    assert.equal((await other.all("tasks")).length, 1);
});

test("CSV cells that could run as formulas are neutralised", () => {
    for (const bad of ["=1+1", "+1", "-1", "@x", " =x", "\tx"]) assert.ok(csvCell(bad).startsWith("\"'"), bad);
    assert.equal(csvCell('a "b"'), '"a ""b"""');
});

test("demo data is valid, restorable and has no active session", async () => {
    const { db, service } = setup();
    for (const lang of ["ar", "en"]) await db.commit(demoOps({ lang, now: START }));
    const data = await service.load();
    await importJSON(openMemory(), exportJSON(data));
    assert.ok(data.habits.length === 6 && data.sessions.every(s => s.status !== "running"));
    assert.ok(exportCSV(data).includes("habit"));
});
