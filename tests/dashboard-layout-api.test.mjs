import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { PGlite } from '@electric-sql/pglite';
import * as layout from '../lib/dashboard-layout.ts';
const require = createRequire(import.meta.url), ts = require('typescript'), { Prisma } = require('@prisma/client');

test('additive migration and authenticated API persist by user/workspace; enforce Premium, revision, restore and retention', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE workspace_memberships (id TEXT PRIMARY KEY, "workspaceId" TEXT NOT NULL, "userId" TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'ACTIVE', UNIQUE("workspaceId","userId"));
      INSERT INTO workspace_memberships VALUES ('a1','a','one','ACTIVE'),('a2','a','two','ACTIVE'),('b1','b','one','ACTIVE');`);
    const before = (await db.query('SELECT * FROM workspace_memberships ORDER BY id')).rows;
    await db.exec(readFileSync('prisma/migrations/20261228120000_trainer_dashboard_layout/migration.sql', 'utf8'));
    const migrated = (await db.query('SELECT * FROM workspace_memberships ORDER BY id')).rows;
    assert.deepEqual(migrated.map(({ dashboardLayout, dashboardLayoutVersion, ...row }) => { assert.equal(dashboardLayout, null); assert.equal(dashboardLayoutVersion, 0); return row; }), before);
    let auth = { workspaceId: 'a', userId: 'one' }, failWrite = false;
    const plans = { a: 'PREMIUM', b: 'PREMIUM' };
    function repo(sql) { return {
      workspaceMembership: {
        findUnique: async ({ where }) => { const { workspaceId, userId } = where.workspaceId_userId; return (await sql.query('SELECT "dashboardLayout", "dashboardLayoutVersion" FROM workspace_memberships WHERE "workspaceId"=$1 AND "userId"=$2', [workspaceId, userId])).rows[0] ?? null; },
        updateMany: async ({ where, data }) => {
          if (failWrite) throw Error('Private database error');
          const result = await sql.query('UPDATE workspace_memberships SET "dashboardLayout"=$1::jsonb, "dashboardLayoutVersion"="dashboardLayoutVersion"+1 WHERE "workspaceId"=$2 AND "userId"=$3 AND status=$4 AND "dashboardLayoutVersion"=$5 RETURNING id', [data.dashboardLayout === Prisma.DbNull ? null : JSON.stringify(data.dashboardLayout), where.workspaceId, where.userId, where.status, where.dashboardLayoutVersion]);
          return { count: result.rows.length };
        },
      },
    }; }
    const client = { ...repo(db), $transaction: callback => db.transaction(sql => callback(repo(sql))) };
    const record = { exports: {} };
    const dependencies = {
      '@prisma/client': { Prisma }, '@/lib/prisma': { prisma: client },
      '@/lib/trainer-workspace': { requireTrainerWorkspace: async () => { if (!auth) throw Error(); return auth; } },
      '@/lib/workspace-entitlements-server': { loadWorkspaceTrainerPlan: async workspace => plans[workspace] },
      '@/lib/portal-auth': { validRequestOrigin: request => request.headers.get('origin') === new URL(request.url).origin },
      '@/lib/dashboard-layout': layout,
    };
    new Function('require','module','exports',ts.transpileModule(readFileSync('app/api/admin/dashboard-layout/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>{if(name in dependencies)return dependencies[name];throw Error(name);},record,record.exports);
    const api = record.exports;
    const put = (body, origin = 'https://qa.test') => api.PUT(new Request('https://qa.test/api/admin/dashboard-layout', { method: 'PUT', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const read = async () => { const response = await api.GET(); assert.equal(response.headers.get('cache-control'), 'private, no-store'); assert.equal(response.status, 200); return response.json(); };
    assert.deepEqual(await read(), { canCustomize: true, layout: null, effectiveLayout: null, revision: 0 });
    const custom = layout.moveDashboardSection(layout.defaultDashboardLayout(), 'events', 0); custom.sections[2].visible = false;
    const first = await put({ layout: custom, revision: 0 }); assert.equal(first.status, 200);
    assert.deepEqual((await read()).effectiveLayout, custom, 'new requests reload persisted preferences');
    auth = { workspaceId: 'a', userId: 'two' }; assert.equal((await read()).layout, null);
    auth = { workspaceId: 'b', userId: 'one' }; assert.equal((await read()).layout, null);
    auth = { workspaceId: 'a', userId: 'one' };
    plans.a = 'STARTER'; const locked = await read(); assert.equal(locked.effectiveLayout, null); assert.deepEqual(locked.layout, custom);
    assert.equal((await put({ layout: null, revision: 1 })).status, 403); assert.deepEqual((await read()).layout, custom);
    plans.a = 'PREMIUM'; assert.deepEqual((await read()).effectiveLayout, custom);
    const competing = await Promise.all([put({ layout: custom, revision: 1 }), put({ layout: null, revision: 1 })]);
    assert.deepEqual(competing.map(response => response.status).sort(), [200,409]);
    const current = await read(); assert.equal(current.revision, 2);
    assert.equal((await put({ layout: layout.defaultDashboardLayout(), revision: 2 })).status, 200);
    assert.equal((await read()).effectiveLayout, null); assert.equal((await read()).revision, 3);
    assert.equal((await db.query(`SELECT "dashboardLayout" IS NULL AS cleared FROM workspace_memberships WHERE id='a1'`)).rows[0].cleared, true);
    for (const body of [{ layout: custom, revision: 3, workspaceId: 'b' }, { layout: custom, revision: 3, canCustomize: true }, { layout: custom, revision: 3, consistencyEnabled: true }, { layout: { ...custom, sections: custom.sections.slice(1) }, revision: 3 }, { layout: custom, revision: -1 }, { layout: custom }]) assert.equal((await put(body)).status, 400);
    assert.equal((await put({ layout: custom, revision: 3 }, 'https://foreign.test')).status, 403);
    failWrite = true; const failed = await put({ layout: custom, revision: 3 }); assert.equal(failed.status, 500); assert.doesNotMatch(JSON.stringify(await failed.json()), /Private database/);
    assert.equal((await read()).revision, 3);
    auth = null; assert.equal((await api.GET()).status, 401); assert.equal((await put({ layout: custom, revision: 3 })).status, 401);
    assert.equal((await db.query('SELECT COUNT(*)::int AS count FROM workspace_memberships')).rows[0].count, 3);
  } finally { await db.close(); }
});
