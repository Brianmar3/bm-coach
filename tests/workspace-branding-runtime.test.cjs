const fs=require('fs'),ts=require('typescript'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict');
function moduleValue(file,requireFn=require){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:requireFn});return exports;}
test('la cabecera conserva el símbolo oficial y respeta los estilos personalizados', () => {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  function load(file) {
    return moduleValue(file, name => {
      if (name === 'next/image') return { default: ({ priority, unoptimized, ...props }) => React.createElement('img', props) };
      if (name === '@/lib/platform-brand') return moduleValue('lib/platform-brand.ts');
      if (name === '@/componentes/workspace-brand-logo') return load('componentes/workspace-brand-logo.tsx');
      if (name.endsWith('.css')) return { default: {} };
      return require(name);
    });
  }
  const { AppBrandIdentity } = load('componentes/app-brand-identity.tsx');
  const customLogoUrl = 'https://example.public.blob.vercel-storage.com/logo.png';
  const render = (logoMode, displayName = 'ArezGES') => renderToStaticMarkup(React.createElement(AppBrandIdentity, {
    branding: { displayName, logoMode, accentColor: '#3B82F6', customLogoUrl },
  }));
  assert.match(render('DEFAULT'), /<img[^>]+ArezGES-simbolo-transparente/);
  assert.match(render('WHITE'), /<svg[^>]+color:var\(--foreground\)/);
  assert.match(render('ACCENT'), /<svg[^>]+color:#3B82F6/);
  assert.match(render('CUSTOM', 'Club Norte'), /api\/workspace\/logo\/image.*Club Norte/);
  assert.equal(render('DEFAULT', 'BM Training'), render('DEFAULT'));
});
test('un entrenador PREMIUM puede previsualizar su archivo inactivo y los alumnos sólo leen el logo activo de su espacio', async () => {
  const source = 'https://a.public.blob.vercel-storage.com/logo.png';
  const other = 'https://b.public.blob.vercel-storage.com/logo.png';
  let portal = false;
  let premium = true;
  let mode = 'DEFAULT';
  let reads = 0;
  const exports = {};
  const deps = {
    '@vercel/blob': { get: async () => { reads++; return { stream: 'logo', blob: { contentType: 'image/png' } }; } },
    '@/lib/admin-api-auth': { requireAdminApiResponse: async () => portal },
    '@/lib/portal-auth': { getPortalSession: async () => portal ? { credential: { student: { workspaceId: 'student-space' } } } : null },
    '@/lib/trainer-workspace': { requireTrainerWorkspace: async () => ({ workspaceId: 'trainer-space' }) },
    '@/lib/workspace-branding': { normalizeCustomLogoUrl: value => value },
    '@/lib/workspace-branding-server': { loadWorkspaceBranding: async id => {
      assert.equal(id, portal ? 'student-space' : 'trainer-space');
      return { logoMode: mode, customLogoUrl: source, isPremium: premium };
    } },
  };
  const code = ts.transpileModule(fs.readFileSync('app/api/workspace/logo/image/route.ts','utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(code, { exports, require: name => deps[name], Request, Response, URL, process: { env: { BLOB_READ_WRITE_TOKEN: 'fixture' } } });
  const check = async (url, status) => assert.equal((await exports.GET(new Request('https://test.local/api/workspace/logo/image?source=' + encodeURIComponent(url)))).status, status);
  await check(source, 200);
  await check(other, 404);
  premium = false;
  await check(source, 404);
  portal = true;
  premium = true;
  await check(source, 404);
  mode = 'CUSTOM';
  await check(source, 200);
  await check(other, 404);
  assert.equal(reads, 2);
});
test('el refresco de marca del alumno consulta sólo el espacio de la sesión y no admite caché', async () => {
  let workspaceId;
  let session = 'space-a';
  const queried = [];
  const exports = {};
  const deps = {
    '@/lib/portal-auth': { getPortalSession: async () => session ? { credential: { student: { workspaceId: session } } } : null },
    '@/lib/workspace-branding-server': { loadWorkspaceBranding: async id => {
      queried.push(id);
      return { displayName: id, logoMode: id === 'space-a' ? 'ACCENT' : 'DEFAULT' };
    } },
  };
  const code = ts.transpileModule(fs.readFileSync('app/api/portal/branding/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(code, { exports, Response, require: name => deps[name] });
  const request = new Request('https://test.local/api/portal/branding?workspaceId=other');
  for (workspaceId of ['space-a', 'space-b']) {
    session = workspaceId;
    const response = await exports.GET(request);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.equal((await response.json()).displayName, workspaceId);
  }
  session = null;
  assert.equal((await exports.GET(request)).status, 401);
  assert.deepEqual(queried, ['space-a', 'space-b']);
});
