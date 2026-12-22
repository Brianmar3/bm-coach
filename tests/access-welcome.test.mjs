import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);

function load(path, mocks = {}, globals = {}) {
  const module = { exports: {} };
  const file = new URL(path, import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
    fileName: file.pathname,
  });
  runInNewContext(outputText, {
    module, exports: module.exports,
    require: (name) => name in mocks ? mocks[name] : require(name),
    Response, Request, Headers, URL, process, ...globals,
  });
  return module.exports;
}

const profile = () => load("../lib/access-profile.ts", {}, {
  window: { get localStorage() { throw new Error("Storage denied"); } },
});

test("preferencia local bloqueada no impide elegir ni llegar al formulario", () => {
  const { rememberedAccessProfile, rememberAccessProfile, accessLoginPath } = profile();
  assert.equal(rememberedAccessProfile(), null);
  assert.doesNotThrow(() => rememberAccessProfile("student"));
  assert.equal(accessLoginPath("student"), "/portal/login?mode=student");
});

test("preferencia local se recuerda y valores desconocidos se descartan", () => {
  const storage = new Map();
  const { rememberedAccessProfile, rememberAccessProfile, ACCESS_PROFILE_KEY } = load("../lib/access-profile.ts", {}, {
    window: { localStorage: { getItem: (name) => storage.get(name), setItem: (name, value) => storage.set(name, value) } },
  });
  assert.equal(rememberedAccessProfile(), null);
  rememberAccessProfile("student");
  assert.equal(rememberedAccessProfile(), "student");
  rememberAccessProfile("admin");
  assert.equal(rememberedAccessProfile(), "admin");
  storage.set(ACCESS_PROFILE_KEY, "platform");
  assert.equal(rememberedAccessProfile(), null);
});

const experience = load("../lib/portal-experience.ts", { "@/lib/session-persistence": { AUTH_SESSION_MAX_AGE_SECONDS: 3600 } });
class Redirect extends Error {}

function home({ student = false, trainer = false, master = false, preferred, invalidTrainer = false } = {}) {
  const values = new Map();
  if (trainer || invalidTrainer) values.set("admin", "test");
  if (master) values.set("platform", "test");
  if (preferred) values.set(experience.LAST_PORTAL_COOKIE, preferred);
  return load("../app/page.tsx", {
    "next/headers": { cookies: async () => ({ has: (name) => values.has(name), get: (name) => ({ value: values.get(name) }) }) },
    "next/navigation": { redirect: (path) => { throw new Redirect(path); } },
    "@/lib/admin-auth": { ADMIN_SESSION_COOKIE: "admin", PLATFORM_SESSION_COOKIE: "platform" },
    "@/lib/portal-experience": experience,
    "@/lib/prisma": { prisma: {} },
    "@/lib/trainer-workspace": { requireTrainerWorkspace: async () => {
      if (invalidTrainer) throw new Error("Revoked");
      return { id: "trainer" };
    } },
    "@/lib/portal-auth": { getPortalSession: async () => student ? { id: "student" } : null },
    "@/lib/platform-session-access": { platformSessionAccess: async () => ({ user: master ? { id: "master" } : null }) },
    "@/componentes/access-welcome": { AccessWelcome() {} },
  }).default;
}

test("entrada general valida las sesiones en servidor antes de consultar preferencias locales", async () => {
  const params = { searchParams: Promise.resolve({}) };
  await assert.rejects(home({ student: true, preferred: "admin" })(params), { message: "/portal" });
  await assert.rejects(home({ trainer: true, preferred: "student" })(params), { message: "/dashboard" });
  await assert.rejects(home({ trainer: true, student: true, preferred: "admin" })(params), { message: "/dashboard" });
  await assert.rejects(home({ master: true })(params), { message: "/platform" });
  assert.equal((await home({ invalidTrainer: true, preferred: "admin" })(params)).props.alwaysChoose, undefined);
  assert.equal((await home({ trainer: true })({ searchParams: Promise.resolve({ cambiar: "1" }) })).props.alwaysChoose, true);
});

test("el cierre de sesión limpia la cookie de cada portal y preserva la otra", async () => {
  for (const portal of ["student", "admin"]) {
    const values = new Map([["admin", "admin-cookie"], ["student", "student-cookie"], [experience.LAST_PORTAL_COOKIE, portal]]);
    const deleted = [];
    const mocks = {
      "next/headers": { cookies: async () => ({ set: (key, value) => values.set(key, value), get: (key) => ({ value: values.get(key) }) }) },
      "@/lib/admin-auth": { ADMIN_SESSION_COOKIE: "admin", clearAdminSessionCookieOptions: () => ({}) },
      "@/lib/portal-experience": experience,
      "@/lib/prisma": { prisma: { studentPortalSession: { delete: async ({ where }) => deleted.push(where.id) } } },
      "@/lib/portal-auth": {
        PORTAL_COOKIE: "student", validRequestOrigin: () => true,
        clearPortalSessionCookieOptions: () => ({}), getPortalSession: async () => ({ id: "test-student-session" }),
      },
    };
    const route = portal === "student" ? "portal/logout" : "admin/auth/logout";
    const { POST } = load("../app/api/" + route + "/route.ts", mocks);
    assert.equal((await POST(new Request("https://test.invalid", { method: "POST" }))).status, 200);
    assert.equal(values.get(portal), "");
    assert.equal(values.get(portal === "student" ? "admin" : "student"), portal === "student" ? "admin-cookie" : "student-cookie");
    assert.equal(values.get(experience.LAST_PORTAL_COOKIE), "");
    assert.deepEqual(deleted, portal === "student" ? ["test-student-session"] : []);
  }
});


test("el proxy mantiene el acceso directo a formularios, invitaciones y recuperación", async () => {
  const { NextRequest, NextResponse } = require("next/server");
  const auth = await import("../lib/admin-auth.ts");
  const { proxy } = load("../proxy.ts", {
    "next/server": { NextResponse },
    "@/lib/admin-auth": auth,
    "@/lib/master-access": {},
    "@/lib/platform-session-access": {},
    "@/lib/portal-experience": experience,
    "@/lib/student-notification-destination": await import("../lib/student-notification-destination.ts"),
    "@/lib/prisma": { prisma: {} },
    "@/lib/trainer-session-access": {},
  });

  for (const path of ["/", "/?cambiar=1", "/admin/login?next=%2Falumnos", "/portal/login?mode=student", "/join/student/test", "/trainer/invite/test", "/trainer/reset-password/test", "/portal/recuperar-contrasena"]) {
    const response = await proxy(new NextRequest("https://test.invalid" + path));
    assert.equal(response.headers.get("location"), null, path);
  }
  for (const path of ["/dashboard", "/alumnos"]) {
    const response = await proxy(new NextRequest("https://test.invalid" + path));
    const destination = new URL(response.headers.get("location"));
    assert.equal(destination.pathname, "/admin/login");
    assert.equal(destination.searchParams.get("next"), path);
  }
});
