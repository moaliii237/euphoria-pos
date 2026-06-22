// Assemble a runnable Next.js standalone bundle.
//
// `next build` with output:"standalone" emits .next/standalone/server.js plus the minimal
// node_modules, but it does NOT copy the static assets, the /public folder, or our Drizzle
// migrations. This script copies those three things into place so `node server.js` runs as a
// complete app. The Electron build (and the headless smoke test) both run the result.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const standalone = join(root, ".next", "standalone");
if (!existsSync(join(standalone, "server.js"))) {
  console.error("No standalone build found. Run `npm run build` first.");
  process.exit(1);
}

function copy(from, to, label) {
  const src = join(root, from);
  if (!existsSync(src)) { console.warn(`skip ${label}: ${from} not found`); return; }
  const dest = join(standalone, to);
  mkdirSync(join(dest, ".."), { recursive: true });
  cpSync(src, dest, { recursive: true });
  console.log(`copied ${label}  ${from} -> .next/standalone/${to}`);
}

copy(".next/static", ".next/static", "static assets");
copy("public", "public", "public folder (fonts, images)");
copy("drizzle", "drizzle", "database migrations");

console.log("standalone bundle assembled");
