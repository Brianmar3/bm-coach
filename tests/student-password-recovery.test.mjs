import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(path, mocks = {}, globals = {}) {
  const loaded = { exports: {} };
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  new Function("require", "module", "exports", ...Object.keys(globals), outputText)(
    (key) => key === '@/lib/student-access-email' ? ({assertStudentAccessEmailAvailable:async()=>{},lockStudentAccessEmail:async()=>{},StudentAccessEmailConflict:class extends Error{}}) : key in mocks ? mocks[key] : require(key), loaded, loaded.exports, ...Object.values(globals),
  );
  return loaded.exports;
}
const origin = "https://app.example.test";
const hash = (value) => createHash("sha256").update(value).digest("hex");
const mail = load("../lib/student-recovery-mail.ts", { "server-only": {}, "@/lib/platform-public-url": { CURRENT_PUBLIC_ORIGIN: origin }, "@/lib/recovery-email": require("../lib/recovery-email.ts") });
const config = { origin, apiKey: "fixture", from: "accounts@example.test" };

test("Resend exige remitente explícito, origen válido y confirmación del proveedor", async () => {
  const env = { STUDENT_RECOVERY_ENABLED: "true", STUDENT_RECOVERY_RESEND_API_KEY: "fixture", STUDENT_RECOVERY_FROM: "ACCOUNTS@example.test" };
  assert.deepEqual(mail.recoveryMailConfig(env), config);
  assert.equal(mail.recoveryMailConfig({ ...env, STUDENT_RECOVERY_FROM: "" }), null);
  assert.equal(mail.recoveryMailConfig({ ...env, STUDENT_RECOVERY_ORIGIN: "https://example.test/?next=other" }), null);
  assert.equal(mail.recoveryEmail("a..b@example.test"), null);
  assert.equal(mail.recoveryEmail("a@example.test\nBcc: otra@example.test"), null);
  let request;
  const send = async (url, options) => { request = { url, options }; return Response.json({ id: "fixture-message" }); };
  await mail.sendRecoveryLink(config, "student@example.test", "VERIFY", "fixture-token", "fixture-id", send);
  const payload = JSON.parse(request.options.body);
  assert.deepEqual(payload.to, ["student@example.test"]);
  const url = new URL(payload.text.split("\n")[2]);
  assert.equal(url.origin, origin);
  assert.equal(url.search, "");
  assert.equal(url.hash, "#action=verificar&token=fixture-token");
  await assert.rejects(mail.sendRecoveryLink(config, "student@example.test", "RESET", "token", "id", async () => Response.json({}, { status: 403 })));
  await assert.rejects(mail.sendRecoveryLink(config, "student@example.test", "RESET", "token", "id", async () => Response.json({})));
});

function adapter(db) {
  return {
    $queryRaw: async (strings, ...args) => (await db.query(strings.reduce((sql, part, i) => sql + (i ? "$" + i : "") + part, ""), args)).rows,
    $transaction: (operation) => db.transaction((tx) => operation(adapter(tx))),
    studentRecoveryToken: {
      async findUnique({ where, include }) {
        const { rows: [row] } = await db.query('SELECT * FROM "student_recovery_tokens" WHERE "tokenHash"=$1', [where.tokenHash]);
        if (!row) return null;
        if (include) row.credential = (await db.query('SELECT * FROM "student_portal_credentials" WHERE "studentId"=$1', [row.studentId])).rows[0];
        return row;
      },
      async deleteMany({ where }) { await db.query('DELETE FROM "student_recovery_tokens" WHERE "studentId"=$1', [where.studentId]); },
    },
    studentPortalCredential: {
      async update({ where, data }) {
        for (const key of Object.keys(data)) await db.query('UPDATE "student_portal_credentials" SET "' + key + '"=$1 WHERE "studentId"=$2', [data[key], where.studentId]);
      },
    },
    studentPortalSession: {
      async deleteMany({ where }) { await db.query('DELETE FROM sessions WHERE student=$1', [where.studentId]); },
    },
  };
}

test("migración real: correo único, verificación de la propia cuenta, expiración, consumo único y revocación", async (t) => {
  const db = new PGlite({ parsers: { 1114: (value) => new Date(value + "Z") } });
  t.after(() => db.close());
  await db.exec(`CREATE TABLE "student_portal_credentials" ("studentId" TEXT PRIMARY KEY, "active" BOOLEAN DEFAULT true, "mustChangePassword" BOOLEAN DEFAULT false, "passwordHash" TEXT DEFAULT 'old', "failedLoginAttempts" INT DEFAULT 0, "lockedUntil" TIMESTAMP); CREATE TABLE sessions (student TEXT);`);
  await db.exec(readFileSync(new URL("../prisma/migrations/20261222130000_student_password_recovery/migration.sql", import.meta.url), "utf8"));
  await db.exec(readFileSync(new URL("../prisma/migrations/20261223090000_student_recovery_enrollment/migration.sql", import.meta.url), "utf8"));
  await db.exec("INSERT INTO student_portal_credentials (\"studentId\") VALUES ('a'),('b'); INSERT INTO sessions VALUES ('a'),('a'),('b');");
  const service = load("../lib/student-recovery.ts", {
    "server-only": {}, "@/lib/prisma": { prisma: adapter(db) },
    "@/lib/portal-auth": { sessionTokenHash: hash }, "@/lib/student-recovery-mail": mail,
  });
  const issue = (token, student, purpose, email, proof = "old", expiry = Date.now() + 60000) => db.query(
    'INSERT INTO "student_recovery_tokens" VALUES ($1,$2,$3,$4,$5,$6)',
    [hash(token), student, purpose, email, hash(proof), new Date(expiry)],
  );
  const verify = (token, student) => service.consumeRecoveryLink(token, { purpose: "VERIFY", studentId: student });
  const reset = (token) => service.consumeRecoveryLink(token, { purpose: "RESET", newPasswordHash: "new" });
  const email = "verified@example.test";
  await issue("link", "a", "VERIFY", email);
  await assert.rejects(verify("link", "b"), service.InvalidRecoveryLink);
  await verify("link", "a");
  await assert.rejects(verify("link", "a"), service.InvalidRecoveryLink);
  await issue("duplicate", "b", "VERIFY", email);
  await assert.rejects(verify("duplicate", "b"), /unique/);
  await issue("expired", "a", "RESET", email, "old", Date.now() - 1000);
  await issue("outdated", "a", "RESET", email, "older");
  await assert.rejects(reset("expired"), service.InvalidRecoveryLink);
  await assert.rejects(reset("outdated"), service.InvalidRecoveryLink);
  await issue("valid", "a", "RESET", email);
  const results = await Promise.allSettled([reset("valid"), reset("valid")]);
  assert.equal(results.filter(({ status }) => status === "fulfilled").length, 1);
  assert.deepEqual((await db.query("SELECT student FROM sessions")).rows, [{ student: "b" }]);
  assert.equal((await db.query('SELECT "passwordHash" FROM student_portal_credentials WHERE "studentId"=$1', ["a"])).rows[0].passwordHash, "new");
  const now = new Date();
  const request = (at = now) => service.allowRecoveryRequest("secret", "email", email, 3, 1000, at);
  assert.equal((await Promise.all(Array.from({ length: 8 }, () => request()))).filter(Boolean).length, 3);
  assert.equal(await request(new Date(now.getTime() + 1001)), true);
});

test("solicitar recuperación siempre devuelve el mismo mensaje público y procesa el envío en diferido", async () => {
  for (const mode of ["unknown", "verified", "address-limited", "provider-error"]) {
    const callbacks = [];
    let lookedUp = false;
    let issued = false;
    const route = load("../app/api/portal/password-recovery/route.ts", {
      "next/server": { after: (callback) => callbacks.push(callback) },
      "@/lib/prisma": { prisma: { studentPortalCredential: { findUnique: async (args) => {
        lookedUp = true;
        assert.deepEqual(args.where, { recoveryEmail: "student@example.test" });
        return mode === "unknown" ? null : { active: true, mustChangePassword: false };
      } } } },
      "@/lib/portal-auth": { validRequestOrigin: () => true },
      "@/lib/student-recovery-mail": { ...mail, recoveryMailConfig: () => config },
      "@/lib/student-recovery": {
        recoveryNetwork: () => "shared",
        allowRecoveryRequest: async (_secret, purpose) => purpose === "maintenance" ? false : purpose !== "reset-email" || mode !== "address-limited",
        issueRecoveryLink: async () => { issued = true; if (mode === "provider-error") throw new Error("fixture"); },
      },
    }, { console: { error() {} } });
    const response = await route.POST(new Request(origin, { method: "POST", body: JSON.stringify({ action: "request", email: "Student@example.test" }) }));
    assert.equal(response.status, 202);
    assert.deepEqual(await response.json(), { accepted: true });
    assert.equal(lookedUp, false);
    await callbacks[0]();
    assert.equal(lookedUp, mode !== "address-limited");
    assert.equal(issued, mode === "verified" || mode === "provider-error");
  }
});
