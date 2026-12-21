import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { AREZGES, platformDisplayName } from "../lib/platform-brand.ts";
import { resolveWorkspaceBranding } from "../lib/workspace-branding.ts";

const read = (file: string) => readFileSync(file, "utf8");
test("legacy names display ArezGES without changing custom tenant brands", () => {
  for (const name of ["BM Training", "ArezHub", " bm training "]) assert.equal(platformDisplayName(name), "ArezGES");
  assert.equal(platformDisplayName("Club Norte"), "Club Norte");
  assert.equal(resolveWorkspaceBranding({ businessName: "Club Norte", systemName: "ArezHub", logoMode: "CUSTOM", customLogoUrl: "https://example.public.blob.vercel-storage.com/logo.png" }, "PREMIUM").displayName, "Club Norte");
  assert.equal(resolveWorkspaceBranding({ systemName: "ArezHub" }, "PREMIUM").displayName, AREZGES.name);
});
test("official theme assets are transparent vectors, with identical geometry", () => {
  const dark = read(`public${AREZGES.horizontal}`);
  const light = read(`public${AREZGES.horizontalLight}`);
  assert.equal(dark.replace(/fill="[^"]+"/g, ""), light.replace(/fill="[^"]+"/g, ""));
  for (const source of [dark, light]) {
    assert.match(source, /viewBox="0 0 1600 454"/);
    assert.match(source, /#D7B36D|#A37A36/);
    assert.doesNotMatch(source, /<image|<rect|<text|<script/);
  }
  const css = read("componentes/platform-wordmark.module.css");
  assert.match(css, /data-theme="light"/);
  assert.doesNotMatch(css, /filter:|background:/);
  assert.doesNotMatch(read("componentes/login-card.module.css"), /\.brand\s*\{[^}]*background:/);
});
test("PWA identities and Android update identifiers remain stable", () => {
  for (const target of ["master", "portal"]) {
    const manifest = JSON.parse(read(`public/${target}/manifest.webmanifest`));
    assert.equal(manifest.id, `/${target}`);
    assert.equal(manifest.start_url, `/${target}`);
    assert.match(manifest.name, /^ArezGES/);
    for (const icon of manifest.icons) assert.ok(readFileSync(`public${icon.src}`).length > 100);
  }
  const config = JSON.parse(read("bm-training-capacitor/capacitor.config.json"));
  assert.equal(config.appId, "com.bmtraining.app");
  assert.equal(config.appName, AREZGES.name);
  assert.equal(config.server.url, "https://bm-training-app.vercel.app");
  const gradle = read("bm-training-capacitor/android/app/build.gradle");
  assert.match(gradle, /applicationId "com.bmtraining.app"/);
  assert.match(gradle, /bm-training-upload\.keystore/);
  assert.match(gradle, /keyAlias "bmtraining"/);
  assert.match(read("bm-training-capacitor/android/app/src/main/res/values/styles.xml"), /windowSplashScreenAnimatedIcon">@drawable\/bm_splash_empty/);
});
test("offline cache includes both wordmarks and the new symbol, without changing storage identities", () => {
  const sw = read("public/sw.js");
  for (const asset of [AREZGES.horizontal, AREZGES.horizontalLight, AREZGES.monogram]) assert.ok(sw.includes(asset));
  assert.match(sw, /const OFFLINE_CACHE = "bm-public-offline-v1"/);
  assert.match(sw, /arezges-badge-96\.png/);
  assert.match(read("app/layout.tsx"), /bm-appearance-v1/);
});
