// Rasterize the Euphoria brand SVGs to PNG (transparent + on-white) for everyday use:
// WhatsApp, slide decks, print, sign-makers. Uses sharp from the app's node_modules.
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { existsSync } from "node:fs";

const here = dirname(fileURLToPath(import.meta.url));
let sharp;
try {
  const p = join(here, "..", "app", "node_modules", "sharp", "lib", "index.js");
  sharp = (await import(pathToFileURL(p).href)).default;
} catch { try { sharp = (await import("sharp")).default; } catch { /* */ } }
if (!sharp) { console.warn("sharp not found"); process.exit(0); }

const white = { r: 255, g: 255, b: 255, alpha: 1 };
const jobs = [
  // [source svg, output png, width, background]
  ["euphoria-mark.svg",            "euphoria-mark.png",            1024, null],
  ["euphoria-mark-reverse.svg",    "euphoria-mark-reverse.png",    1024, null],
  ["euphoria-mark-hero-firouzeh.svg","euphoria-mark-hero-firouzeh.png",1024, null],
  ["euphoria-primary.svg",         "euphoria-primary.png",         1600, white],
  ["euphoria-primary.svg",         "euphoria-primary-transparent.png", 1600, null],
  ["euphoria-horizontal.svg",      "euphoria-horizontal.png",      1800, white],
];

for (const [src, outName, width, bg] of jobs) {
  const inPath = join(here, src);
  if (!existsSync(inPath)) { console.warn("skip (missing)", src); continue; }
  let img = sharp(inPath, { density: 384 }).resize({ width });
  if (bg) img = img.flatten({ background: bg });
  await img.png().toFile(join(here, outName));
  console.log("wrote", outName);
}
console.log("brand PNGs done");
