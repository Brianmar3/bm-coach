import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const require = createRequire(import.meta.url);
const ts = require("typescript");
function loader(overrides) {
  const cache = new Map();
  function load(file) {
    file = path.resolve(file);
    if (cache.has(file)) return cache.get(file).exports;
    const record = { exports: {} }; cache.set(file, record);
    const source = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
    const resolve = name => {
      if (Object.hasOwn(overrides, name)) return overrides[name];
      if (name === "server-only") return {};
      if (!name.startsWith("@/") && !name.startsWith(".")) return require(name);
      const base = name.startsWith("@/") ? path.resolve(name.slice(2)) : path.resolve(path.dirname(file), name);
      return load([base + ".ts", base + ".tsx", base].find(existsSync));
    };
    new Function("require", "module", "exports", source)(resolve, record, record.exports);
    return record.exports;
  }
  return load;
}
const date = value => new Date(value + "T00:00:00Z");
const previousEnv = {};
const keys = ["AUTOMATIC_ABSENCES_ENABLED", "AUTOMATIC_ABSENCES_WORKSPACE_IDS", "AUTOMATIC_ABSENCES_START_WEEK"];

test("cierre persistido reutiliza datos reales, conserva correcciones y respeta el espacio", async () => {
  for (const key of keys) previousEnv[key] = process.env[key];
  Object.assign(process.env, { AUTOMATIC_ABSENCES_ENABLED: "true", AUTOMATIC_ABSENCES_WORKSPACE_IDS: "bm", AUTOMATIC_ABSENCES_START_WEEK: "2026-12-07" });
  const stored = new Map();
  const student = { id: "ana", createdAt: date("2026-11-02"), data: { status: "activo", joinedAt: "2026-11-02", flexibleSchedule: "Flexible" },
    membershipHistory: [{ startDate: date("2026-11-02"), endDate: null, frequencyDays: 3, status: "ACTIVE", serviceType: "CLASSES" }], statusEvents: [], weeklyClasses: [] };
  const entries = [{ id: "a", date: "2026-12-07", status: "PRESENT", occurrenceId: null, scheduleId: null }, { id: "b", date: "2026-12-09", status: "PRESENT", occurrenceId: null, scheduleId: null }];
  let suspensions = 0;
  const occurrences = [];
  const db = {
    studentRecord: { findMany: async ({ where }) => { assert.equal(where.workspaceId, "bm"); return [student]; } },
    classOccurrence: { findMany: async ({ where }) => { assert.equal(where.workspaceId, "bm"); return occurrences; } },
    classDaySuspension: { count: async ({ where }) => { assert.equal(where.workspaceId, "bm"); return suspensions; } },
    studentAttendanceClosure: {
      upsert: async ({ where, create, update }) => {
        assert.equal(where.workspaceId_studentId_weekStart.workspaceId, "bm"); assert.deepEqual(update, {});
        if (!stored.has(create.studentId)) stored.set(create.studentId, { ...create, id: "closure", dismissed: [], correctionReason: null, updatedAt: date("2026-12-14") });
      },
      findMany: async ({ where }) => { assert.equal(where.workspaceId, "bm"); assert.equal(where.student.workspaceId, "bm"); return [...stored.values()].filter(row => !where.studentId || row.studentId === where.studentId); },
    },
  };
  const load = loader({ "@/lib/prisma": { prisma: db }, "@/lib/coached-students": { coachedStudentsWhere: {} },
    "@/lib/weekly-attendance-data": { loadWeeklyAttendance: async (_start, workspaceId, targetDb) => { assert.equal(workspaceId, "bm"); assert.equal(targetDb, db); return { students: [{ id: "ana", entries }] }; } } });
  const service = load("lib/automatic-absence-data.ts");
  try {
    assert.equal(await service.closeAutomaticAbsenceWeek("other", "2026-12-14", db), 0);
    assert.equal(await service.closeAutomaticAbsenceWeek("bm", "2026-12-07", db), 0);
    await service.closeAutomaticAbsenceWeek("bm", "2026-12-14", db);
    await service.closeAutomaticAbsenceWeek("bm", "2026-12-14", db);
    assert.equal(stored.size, 1);
    const view = async () => (await service.loadAutomaticAbsences("bm", "ana", "2026-12-07", "2026-12-14", "2026-12-14", db))[0];
    assert.equal((await view()).absences.length, 1);
    stored.get("ana").dismissed = ["weekly:1"];
    await service.closeAutomaticAbsenceWeek("bm", "2026-12-14", db);
    assert.equal((await view()).absences.length, 0);
    stored.get("ana").dismissed = [];
    entries.push({ id: "late", date: "2026-12-11", status: "PRESENT", occurrenceId: null, scheduleId: null });
    assert.equal((await view()).absences.length, 0);
    entries.pop();
    for (const mutation of [() => { student.data.status = "inactivo"; }, () => { student.data.joinedAt = "2026-12-09"; },
      () => { student.membershipHistory.push({ ...student.membershipHistory[0], startDate: date("2026-12-09") }); },
      () => { student.statusEvents = [{ type: "SUSPENSION", eventDate: date("2026-12-08") }]; }, () => { suspensions = 1; }]) {
      mutation(); assert.equal((await view()).absences.length, 0);
      student.data.status = "activo"; student.data.joinedAt = "2026-11-02"; student.membershipHistory.length = 1; student.statusEvents = []; suspensions = 0;
    }
    student.data.flexibleSchedule = "";
    student.weeklyClasses = [{ scheduleId: "friday", assignedAt: date("2026-11-02"), endedAt: null }];
    entries.push({ id: "pending", date: "2026-12-11", status: "NO_RECORD", occurrenceId: "held-friday", scheduleId: "friday" });
    occurrences.push({ id: "held-friday", status: "COMPLETED", taughtAt: null, responses: [] });
    stored.get("ana").mode = "FIXED";
    assert.deepEqual((await view()).absences, [{ key: "held-friday", date: "2026-12-11" }]);
    occurrences[0].status = "SCHEDULED"; assert.equal((await view()).absences.length, 0);
    occurrences[0].status = "COMPLETED"; student.weeklyClasses = []; assert.equal((await view()).absences.length, 0);
    student.weeklyClasses = [{ scheduleId: "friday", assignedAt: new Date("2026-12-12T12:00:00Z"), endedAt: null }];
    assert.equal((await view()).absences.length, 0);
    assert.deepEqual(await service.loadAutomaticAbsences("other", "ana", "2026-12-07", "2026-12-14", "2026-12-14", db), []);
  } finally { for (const key of keys) { if (previousEnv[key] === undefined) delete process.env[key]; else process.env[key] = previousEnv[key]; } }
});

test("migración aislada conserva unicidad, corrección y separación de cierres", async () => {
  const db = new PGlite();
  try {
    await db.exec('CREATE TABLE students (id TEXT PRIMARY KEY); INSERT INTO students VALUES (\'a\'), (\'b\');');
    await db.exec(readFileSync("prisma/migrations/20261230150000_student_attendance_closures/migration.sql", "utf8"));
    const insert = `INSERT INTO student_attendance_closures (id,"workspaceId","studentId","weekStart",mode,"updatedAt") VALUES ($1,$2,$3,'2026-12-07','FLEXIBLE',CURRENT_TIMESTAMP)`;
    await db.query(insert, ["one", "workspace-a", "a"]);
    await assert.rejects(db.query(insert, ["duplicate", "workspace-a", "a"]), /duplicate key/);
    await db.query(insert, ["two", "workspace-b", "b"]);
    await db.query('UPDATE student_attendance_closures SET dismissed=$1 WHERE id=$2 AND "workspaceId"=$3', [["weekly:1"], "one", "workspace-a"]);
    const rows = await db.query('SELECT id,dismissed FROM student_attendance_closures WHERE "workspaceId"=$1', ["workspace-b"]);
    assert.deepEqual(rows.rows, [{ id: "two", dismissed: [] }]);
    await assert.rejects(db.query(insert, ["orphan", "workspace-a", "missing"]), /foreign key/);
  } finally { await db.close(); }
});

test("correcciones requieren sesión, espacio, motivo, versión actual y claves válidas", async () => {
  let authenticated = true, matches = true;
  const updates = [];
  const closure = { id: "closure", studentId: "ana", absences: [{ key: "weekly:1", date: null }], dismissed: [], updatedAt: "2026-12-14T00:00:00.000Z" };
  const load = loader({
    "next/headers": { cookies: async () => ({ get: () => ({ value: "session" }) }) },
    "@/lib/admin-auth": { ADMIN_SESSION_COOKIE: "session", verifyAdminSessionValue: () => authenticated ? { ok: true } : { ok: false }, adminAuthError: () => ({ status: 401, error: "No autorizado" }) },
    "@/lib/trainer-workspace": { requireTrainerWorkspace: async () => ({ workspaceId: "bm", userId: "coach-bm" }) },
    "@/lib/automatic-absence-data": { loadAutomaticAbsences: async (workspace, student) => { assert.equal(workspace, "bm"); return matches && student === "ana" ? [closure] : []; } },
    "@/lib/automatic-absence": { automaticAbsenceStart: () => "2026-12-07" },
    "@/lib/prisma": { prisma: { studentAttendanceClosure: { updateMany: async input => { updates.push(input); return { count: 1 }; } } } },
  });
  const { PATCH } = load("app/api/admin/alumnos/[id]/attendance-history/route.ts");
  const request = (body, id = "ana") => PATCH(new Request("http://local/api/history", { method: "PATCH", body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
  const body = { closureId: "closure", dismissed: ["weekly:1"], reason: "Ausencia justificada por el entrenador" };
  assert.equal((await request(body)).status, 200);
  assert.deepEqual(updates[0].where, { id: "closure", workspaceId: "bm", studentId: "ana", student: { workspaceId: "bm" }, updatedAt: date("2026-12-14") });
  assert.equal(updates[0].data.correctedBy, "coach-bm");
  assert.equal((await request({ ...body, dismissed: ["foreign-key"] })).status, 409);
  assert.equal((await request({ ...body, reason: "" })).status, 400);
  assert.equal((await request(body, "other-student")).status, 404);
  matches = false; assert.equal((await request(body)).status, 404);
  authenticated = false; assert.equal((await request(body)).status, 401);
  assert.equal(updates.length, 1);
});

test("vista diferencia fechas reales y cierres flexibles sin fechas inventadas", () => {
  const React = require("react"), { renderToStaticMarkup } = require("react-dom/server");
  const load = loader({ "next/link": { default: ({ href, children, ...props }) => React.createElement("a", { href, ...props }, children) },
    "@/componentes/module-shell": { inputClass: "input" } });
  const { AutomaticAttendanceClosures } = load("componentes/automatic-attendance-closures.tsx");
  const html = renderToStaticMarkup(React.createElement(AutomaticAttendanceClosures, { studentId: "ana", onSaved() {}, closures: [{
    id: "closure", studentId: "ana", weekStart: "2026-12-07", weekEnd: "2026-12-13", expected: 3, present: 2, mode: "FLEXIBLE",
    absences: [{ key: "weekly:1", date: null }], dismissed: [], correctionReason: null, reason: null, updatedAt: "2026-12-14",
  }] }));
  assert.match(html, /Inasistencias automáticas/); assert.match(html, /sin fecha de clase asignada/);
  assert.match(html, /Corregir cierre/); assert.doesNotMatch(html, /href="\/asistencias\?date=/);
});
