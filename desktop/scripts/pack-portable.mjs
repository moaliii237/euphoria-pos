// Assemble a portable Euphoria app folder WITHOUT electron-builder.
//
// electron-builder's Windows path extracts a code-signing toolchain that contains macOS symlinks;
// on a machine without admin / Developer Mode, Windows refuses to create those symlinks and the
// build dies. We don't need any of that to ship a working desktop app, so we assemble it by hand:
//
//   release/Euphoria/
//     Euphoria.exe                 (Electron runtime, renamed)
//     resources/app/               (our main.js + preload.js + package.json)
//     resources/server/            (the compiled Next.js standalone bundle)
//
// Double-clicking Euphoria.exe starts the server and opens the window. The whole folder can be
// zipped and handed to a shop, or fed to an installer maker (Inno Setup) on a machine that has one.
import { cpSync, rmSync, mkdirSync, existsSync, writeFileSync, renameSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const desktop = join(here, "..");
const electronDist = join(desktop, "node_modules", "electron", "dist");
const standalone = join(desktop, "..", "app", ".next", "standalone");
const out = join(desktop, "release", "Euphoria");

if (!existsSync(join(electronDist, "electron.exe"))) throw new Error("electron not installed (run npm install)");
if (!existsSync(join(standalone, "server.js"))) throw new Error("app bundle missing (run npm run pack:app)");

console.log("clearing", out);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

console.log("copying Electron runtime...");
cpSync(electronDist, out, { recursive: true });

// Replace Electron's placeholder app with ours.
rmSync(join(out, "resources", "default_app.asar"), { force: true });
const appDir = join(out, "resources", "app");
mkdirSync(appDir, { recursive: true });
cpSync(join(desktop, "main.js"), join(appDir, "main.js"));
cpSync(join(desktop, "preload.js"), join(appDir, "preload.js"));
cpSync(join(desktop, "license.js"), join(appDir, "license.js"));
cpSync(join(desktop, "license.html"), join(appDir, "license.html"));

// Minimal runtime manifest (the full package.json carries build tooling we don't ship).
const ver = JSON.parse(readFileSync(join(desktop, "package.json"), "utf8")).version;
writeFileSync(join(appDir, "package.json"), JSON.stringify({
  name: "euphoria", productName: "Euphoria", version: ver, main: "main.js",
}, null, 2));

console.log("copying app server bundle...");
cpSync(standalone, join(out, "resources", "server"), { recursive: true });

// Rename the launcher so the window/taskbar shows "Euphoria", not "electron".
const exe = join(out, "Euphoria.exe");
renameSync(join(out, "electron.exe"), exe);

// Stamp the launcher's icon + version metadata with rcedit (so Explorer/taskbar show our brand,
// and right-click > Properties shows "Euphoria"). rcedit ships inside electron-builder's cache;
// if it isn't there, we skip and the app still runs, just with Electron's default exe icon.
function findRcedit() {
  const candidates = [
    join(desktop, "node_modules", "rcedit", "bin", "rcedit-x64.exe"),
  ];
  const cache = join(homedir(), "AppData", "Local", "electron-builder", "Cache", "winCodeSign");
  if (existsSync(cache)) {
    for (const d of readdirSync(cache)) {
      const c = join(cache, d, "rcedit-x64.exe");
      if (existsSync(c)) candidates.push(c);
    }
  }
  return candidates.find(existsSync);
}

const ico = join(desktop, "build", "icon.ico");
const rcedit = findRcedit();
if (rcedit && existsSync(ico)) {
  execFileSync(rcedit, [exe,
    "--set-icon", ico,
    "--set-version-string", "ProductName", "Euphoria",
    "--set-version-string", "FileDescription", "Euphoria - tile & ceramics shop management",
    "--set-version-string", "CompanyName", "Euphoria",
    "--set-file-version", ver,
    "--set-product-version", ver,
  ], { stdio: "inherit" });
  console.log("branded Euphoria.exe (icon + version metadata)");
} else {
  console.warn("rcedit or icon.ico not found, exe keeps the default Electron icon");
}

console.log("portable app assembled at", out);
console.log("launch: release\\Euphoria\\Euphoria.exe");
