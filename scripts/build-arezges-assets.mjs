// Generate platform-specific sizes directly from the official, unmodified SVG kit.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const kit = "public/brand/arezges";
const symbol = await fs.readFile(`${kit}/ArezGES-simbolo-transparente.svg`);
await fs.writeFile("lib/startup-art.ts", `// Generated from the official SVG by scripts/build-arezges-assets.mjs.\nexport const AREZGES_STARTUP_SYMBOL = ${JSON.stringify("data:image/svg+xml," + encodeURIComponent(symbol.toString()))};\n`);
const darkLogo = await fs.readFile(`${kit}/ArezGES-logo-oscuro.svg`);
async function png(file, width, height = width, background) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  let image = sharp(symbol).resize(width, height, { fit: "contain" });
  if (background) image = image.flatten({ background });
  await image.png().toFile(file);
}
for (const [name, size] of [["192", 192], ["512", 512], ["maskable-512", 512], ["apple-180", 180]]) {
  await png(`public/icons/arezges-${name}.png`, size, size, "#000000");
}
// Push badges require a white silhouette with a transparent background.
const whiteSymbol = symbol.toString().replace(/fill="url\(#[^)]+\)"/g, 'fill="#FFFFFF"');
await sharp(Buffer.from(whiteSymbol)).resize(96, 96).png().toFile("public/icons/arezges-badge-96.png");
// Existing asset URLs remain valid for older installed shells, but never serve an old mark.
for (const file of await fs.readdir("public/icons")) {
  if (!/^(arezhub-|bm-training-).+\.png$/.test(file)) continue;
  const { width, height } = await sharp(`public/icons/${file}`).metadata();
  await png(`public/icons/${file}`, width, height, "#000000");
}
for (const file of await fs.readdir("public")) {
  if (!/^(bm-training.*|logo)\.png(?:\.png)?$/.test(file)) continue;
  const horizontal = /logo/.test(file);
  const { width, height } = await sharp(`public/${file}`).metadata();
  await sharp(horizontal ? darkLogo : symbol).resize(width, height, { fit: "contain", background: "#00000000" }).png().toFile(`public/${file}`);
}
await png("public/brand/arezhub-ah.png", 1024);
await sharp(darkLogo).png().toFile("public/brand/arezhub-horizontal.png");
for (const file of ["ArezGES-logo-oscuro.svg", "ArezGES-logo-claro.svg", "ArezGES-simbolo-transparente.svg"]) {
  await fs.copyFile(`${kit}/${file}`, `bm-training-landing/assets/${file}`);
}
await png("bm-training-landing/assets/arezhub-ah.png", 1024);
await sharp(darkLogo).png().toFile("bm-training-landing/assets/arezhub-horizontal.png");
// PNG-compressed ICO supported by modern browsers and Windows.
const icon = await sharp(symbol).resize(256, 256).flatten({ background: "#000000" }).ensureAlpha().png().toBuffer();
const ico = Buffer.alloc(22);
ico.writeUInt16LE(1, 2); ico.writeUInt16LE(1, 4); ico.writeUInt16LE(1, 10); ico.writeUInt16LE(32, 12);
ico.writeUInt32LE(icon.length, 14); ico.writeUInt32LE(22, 18);
await fs.writeFile("app/favicon.ico", Buffer.concat([ico, icon]));

const res = "bm-training-capacitor/android/app/src/main/res";
for (const [density, size] of [["mdpi", 48], ["hdpi", 72], ["xhdpi", 96], ["xxhdpi", 144], ["xxxhdpi", 192]]) {
  for (const name of ["ic_launcher", "ic_launcher_round", "ic_maskable"]) await png(`${res}/mipmap-${density}/${name}.png`, size, size, "#000000");
  // Keep the complete official symbol inside the adaptive icon's central safe circle.
  const layerSize = Math.round(size * 108 / 48);
  const art = await sharp(symbol).resize(Math.round(layerSize * .8)).png().toBuffer();
  await sharp({ create: { width: layerSize, height: layerSize, channels: 4, background: "#00000000" } })
    .composite([{ input: art, gravity: "center" }]).png().toFile(`${res}/mipmap-${density}/ic_launcher_foreground.png`);
  await png(`${res}/drawable-${density}/bm_splash_brand.png`, Math.round(size * 4), Math.round(size * 4));
}
// These legacy launch images are unused by the blank native splash, but stay brand-safe.
for (const directory of await fs.readdir(res)) {
  if (!directory.startsWith("drawable")) continue;
  for (const file of await fs.readdir(`${res}/${directory}`)) {
    if (!/^splash.*\.png$/.test(file)) continue;
    const { width, height } = await sharp(`${res}/${directory}/${file}`).metadata();
    await sharp({ create: { width, height, channels: 4, background: "#000000" } }).png().toFile(`${res}/${directory}/${file}`);
  }
}
// Native status-bar icons are monochrome by Android design; geometry is from the kit.
const paths = [...symbol.toString().matchAll(/<path[^>]+d="([^"]+)"/g)].map(match => match[1]);
const vector = (size, color) => `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${size}dp" android:height="${size}dp" android:viewportWidth="1024" android:viewportHeight="1024">\n${paths.map(d => `    <path android:fillColor="${color}" android:pathData="${d}" />`).join("\n")}\n</vector>\n`;
await fs.writeFile(`${res}/drawable/ic_stat_bm_notification.xml`, vector(24, "#FFFFFFFF"));
// Retire the unused Android sample robot foreground/background fallback.
await fs.writeFile(`${res}/drawable-v24/ic_launcher_foreground.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<bitmap xmlns:android="http://schemas.android.com/apk/res/android" android:src="@mipmap/ic_launcher_foreground" android:gravity="center" />\n');
await fs.writeFile(`${res}/drawable/ic_launcher_background.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android"><solid android:color="#000000" /></shape>\n');
console.log("ArezGES web and Android resources generated from official SVGs.");
