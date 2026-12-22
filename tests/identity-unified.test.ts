import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { AREZGES, platformDisplayName } from "../lib/platform-brand.ts";
import { BM_DEFAULT_ACCENT, resolveWorkspaceBranding, allowedLogoModes } from "../lib/workspace-branding.ts";
import { platformPublicUrl, CURRENT_PUBLIC_ORIGIN, LEGACY_PUBLIC_ORIGIN } from "../lib/platform-public-url.ts";
import { studentInvitationWhatsappText } from "../lib/student-invitation-whatsapp.ts";

test("server and client-shaped settings resolve known defaults before invitations and headers", () => {
  for (const old of ["BM Training", "ArezHub", "AresGES", " aresges "]) {
    const settings = { businessName: old, systemName: old, logoMode: "WHITE", accentColor: "#4378D3" };
    const before = structuredClone(settings);
    const result = resolveWorkspaceBranding(settings, "PREMIUM");
    assert.equal(result.displayName, AREZGES.name);
    assert.equal(result.accentColor, "#4378D3");
    assert.match(studentInvitationWhatsappText("https://example.test/join/student/ficticio", result.displayName), /Te invito a ArezGES/);
    assert.deepEqual(settings, before);
    for (const field of ["workspaceName", "trainerDisplayName"] as const) {
      assert.equal(resolveWorkspaceBranding({ [field]: old }, "PREMIUM").displayName, AREZGES.name);
    }
  }
});
test("legitimate and ambiguous private-logo names and saved colors stay intact", () => {
  for (const name of ["Club Norte", "BM Training", "AresGES", "ArezHub"]) {
    const value = { systemName: name, businessName: name, logoMode: "CUSTOM", customLogoUrl: "https://example.public.blob.vercel-storage.com/logo.png", accentColor: "#D4A72C" };
    const result = resolveWorkspaceBranding(value, "PREMIUM");
    assert.equal(result.displayName, name);
    assert.equal(result.customLogoUrl, value.customLogoUrl);
    assert.equal(result.accentColor, value.accentColor);
  }
  assert.equal(platformDisplayName("BM Training Norte"), "BM Training Norte");
});
test("reset uses champagne, while restoring official logo preserves private uploads and plan limits", () => {
  assert.equal(BM_DEFAULT_ACCENT, "#D7B36D");
  const url = "https://example.public.blob.vercel-storage.com/logo.png";
  const reset = resolveWorkspaceBranding({ logoMode: "DEFAULT", customLogoUrl: url, accentColor: "#4378D3" }, "PREMIUM");
  assert.equal(reset.logoMode, "DEFAULT"); assert.equal(reset.customLogoUrl, url); assert.equal(reset.accentColor, "#4378D3");
  assert.deepEqual(allowedLogoModes("STARTER"), ["DEFAULT", "WHITE"]);
  assert.deepEqual(allowedLogoModes("PRO"), ["DEFAULT", "WHITE", "ACCENT"]);
  assert.deepEqual(allowedLogoModes("PREMIUM"), ["DEFAULT", "WHITE", "ACCENT", "CUSTOM"]);
});
test("new links from both production hosts use ArezGES and local/preview links stay scoped", () => {
  assert.equal(CURRENT_PUBLIC_ORIGIN, "https://app.arezges.com");
  const token = "f".repeat(43);
  for (const route of [`/join/student/${token}`, `/trainer/invite/${token}`, `/trainer/reset-password/${token}`, "/master", "/portal/login"]) {
    for (const origin of [CURRENT_PUBLIC_ORIGIN, LEGACY_PUBLIC_ORIGIN]) {
      assert.equal(platformPublicUrl(route, origin + "/api"), CURRENT_PUBLIC_ORIGIN + route);
    }
    assert.equal(platformPublicUrl(route), CURRENT_PUBLIC_ORIGIN + route);
    for (const base of ["http://127.0.0.1:43690/a", "https://preview.example.test/a"]) assert.equal(platformPublicUrl(route, base), new URL(route, base).href);
  }
});
test("authenticated headers share symbol and complete wrapping tagline; access keeps official wordmark", () => {
  const identity = readFileSync("componentes/app-brand-identity.tsx", "utf8");
  assert.match(identity, /src=\{AREZGES.monogram\}/);
  assert.doesNotMatch(identity, /PlatformWordmark/);
  for (const initial of ["G", "E", "S"]) assert.ok(identity.includes(`<b>${initial}</b>`));
  const css = readFileSync("componentes/app-brand-identity.module.css", "utf8");
  assert.match(css, /flex-wrap:wrap/);
  assert.doesNotMatch(css.split(".subtitle {")[1].split("}")[0], /ellipsis|overflow:hidden/);
  assert.match(readFileSync("componentes/platform-shell.tsx", "utf8"), /<AppBrandIdentity/);
  assert.match(readFileSync("componentes/login-card.tsx", "utf8"), /<PlatformWordmark/);
});
