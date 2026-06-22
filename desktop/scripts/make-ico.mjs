// Build build/icon.ico from build/icon.svg, multi-size, so Windows shows a crisp icon at every
// scale (taskbar, Explorer, Alt-Tab). Each ICO entry is a PNG (Vista+ icons support PNG frames),
// which keeps the file small and lets us reuse sharp (which cannot write .ico directly).
import { existsSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const svg = join(here, "..", "build", "icon.svg");
const ico = join(here, "..", "build", "icon.ico");

let sharp;
try {
  const p = join(here, "..", "..", "app", "node_modules", "sharp", "lib", "index.js");
  sharp = (await import(pathToFileURL(p).href)).default;
} catch { try { sharp = (await import("sharp")).default; } catch { /* */ } }
if (!sharp) { console.warn("sharp not found, cannot build .ico"); process.exit(0); }
if (!existsSync(svg)) { console.error("icon.svg missing"); process.exit(0); }

const sizes = [16, 24, 32, 48, 64, 128, 256];
const pngs = [];
for (const s of sizes) {
  pngs.push({ size: s, buf: await sharp(svg, { density: 384 }).resize(s, s).png().toBuffer() });
}

// ICONDIR header (6 bytes) + one ICONDIRENTRY (16 bytes) per image, then the PNG payloads.
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);            // reserved
header.writeUInt16LE(1, 2);            // type 1 = icon
header.writeUInt16LE(pngs.length, 4);  // image count

const entries = Buffer.alloc(16 * pngs.length);
let offset = 6 + entries.length;
pngs.forEach((p, i) => {
  const e = i * 16;
  entries.writeUInt8(p.size >= 256 ? 0 : p.size, e + 0); // width (0 means 256)
  entries.writeUInt8(p.size >= 256 ? 0 : p.size, e + 1); // height
  entries.writeUInt8(0, e + 2);            // palette
  entries.writeUInt8(0, e + 3);            // reserved
  entries.writeUInt16LE(1, e + 4);         // color planes
  entries.writeUInt16LE(32, e + 6);        // bits per pixel
  entries.writeUInt32LE(p.buf.length, e + 8);  // size of PNG data
  entries.writeUInt32LE(offset, e + 12);   // offset of PNG data
  offset += p.buf.length;
});

writeFileSync(ico, Buffer.concat([header, entries, ...pngs.map((p) => p.buf)]));
console.log("wrote", ico, `(${pngs.length} sizes)`);
