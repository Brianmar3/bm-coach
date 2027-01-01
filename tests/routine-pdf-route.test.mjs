import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const source = readFileSync("app/api/rutinas/[id]/export/route.ts", "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
function setup({ authorized = true, workspace = true, accessible = true } = {}) {
  const calls = [];
  const exports = {};
  const imports = {
    "@/lib/prisma": { prisma: { trainingRoutine: { findUnique: async query => { calls.push(query); return { days: [], id: "routine", private: "secret" }; } } } },
    "@/lib/admin-api-auth": { requireAdminApiResponse: async () => authorized ? null : new Response(null, { status: 401 }) },
    "@/lib/trainer-workspace": {
      requireTrainerWorkspace: async () => { if (!workspace) throw new Error(); return { workspaceId: "workspace-a" }; },
      assertRoutineInWorkspace: async (id, workspaceId, options) => { calls.push({ id, workspaceId, options }); if (!accessible) throw new Error("missing"); },
    },
    "@/lib/workspace-access": { isWorkspaceResourceNotFound: error => error.message === "missing" },
    "@/lib/rutinas": { routineInclude: { days: {} }, serializeRoutine: () => ({ days: [], students: [{ id: "a", name: "Lucía" }], private: "secret" }) },
    "@/lib/routine-pdf-model": { routinePrintData: () => ({ name: "Plan", days: [] }) },
    "@/lib/workspace-branding-server": { loadWorkspaceBranding: async () => ({ displayName: "Entrenador", accentColor: "#123456", logoMode: "CUSTOM", customLogoUrl: "https://allowed.blob/logo" }) },
  };
  new Function("require", "exports", code)(name => { if (!imports[name]) throw new Error(name); return imports[name]; }, exports);
  return { get: () => exports.GET(new Request("https://local/api/rutinas/routine/export"), { params: Promise.resolve({ id: "routine" }) }), calls };
}
test("ruta requiere sesión de entrenador y workspace antes de leer la rutina", async () => {
  for (const [options, status] of [[{ authorized: false }, 401], [{ workspace: false }, 403], [{ accessible: false }, 404]]) {
    const route = setup(options); assert.equal((await route.get()).status, status);
    assert.ok(!route.calls.some(call => call.include));
  }
});
test("ruta limita alumnos al workspace actual y devuelve sólo la proyección imprimible, sin caché", async () => {
  const route = setup(); const response = await route.get(); const result = await response.json();
  assert.equal(response.status, 200); assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("vary"), "Cookie");
  assert.deepEqual(route.calls[0], { id: "routine", workspaceId: "workspace-a", options: { allowGlobal: true } });
  assert.deepEqual(route.calls[1].include.assignments.where, { active: true, student: { workspaceId: "workspace-a" } });
  assert.doesNotMatch(JSON.stringify(result), /secret|private/);
  assert.ok(result.brand.logo.startsWith("/api/workspace/logo/image?source="));
});
