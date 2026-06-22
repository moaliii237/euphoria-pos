// Rasterize build/icon.svg -> build/icon.png (1024). electron-builder turns the PNG into the
// Windows .ico automatically. Uses `sharp` if it is available (Next ships it); otherwise it
// prints a hint and exits 0 so packaging can still proceed with the default icon.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const svg = join(here, "..", "build", "icon.svg");
const png = join(here, "..", "build", "icon.png");

let sharp;
try {
  // sharp lives in the app's node_modules (Next image optimizer dependency).
  // On Windows a dynamic import of an absolute path must be a file:// URL.
  const sharpPath = join(here, "..", "..", "app", "node_modules", "sharp", "lib", "index.js");
  sharp = (await import(pathToFileURL(sharpPath).href)).default;
} catch {
  try { sharp = (await import("sharp")).default; } catch { /* not installed */ }
}

if (!sharp) {
  console.warn("sharp not found, skipping icon generation (electron-builder will use its default icon).");
  process.exit(0);
}
if (!existsSync(svg)) { console.error("icon.svg missing"); process.exit(0); }

await sharp(svg, { density: 384 }).resize(1024, 1024).png().toFile(png);
console.log("wrote", png);
