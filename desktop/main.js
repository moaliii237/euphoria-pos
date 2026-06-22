// Euphoria desktop shell.
//
// The whole application is the Next.js server (in ../app). Here we:
//   1. spawn that server as a child process, using Electron's OWN bundled Node
//      (ELECTRON_RUN_AS_NODE=1) so the customer never has to install Node;
//   2. point all writable data (the embedded Postgres + the per-install session secret) at the
//      user's AppData folder, because the install directory under Program Files is read-only;
//   3. wait for /api/health to confirm the database has migrated + seeded, then show the window;
//   4. offer Backup / Restore + automatic scheduled backup of the whole database;
//   5. (optional) NETWORK MODE: bind to the shop's LAN so several computers share one live database.
//
// Single-PC default: nothing leaves the machine, the server binds to 127.0.0.1 only. Network mode is
// opt-in (one MAIN pc) and stays LAN-only, never the internet. There is no central server.

const { app, BrowserWindow, Menu, dialog, shell, clipboard, ipcMain } = require("electron");
const { spawn } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const net = require("node:net");
const http = require("node:http");
const os = require("node:os");
const { verifyLicense } = require("./license");

const isDev = !app.isPackaged;
let serverProc = null;
let mainWindow = null;
let licenseWindow = null;
let serverPort = 0;
let backupTimer = null;

function serverDir() {
  return isDev
    ? path.join(__dirname, "..", "app", ".next", "standalone")
    : path.join(process.resourcesPath, "server");
}

function dataDir() {
  const dir = path.join(app.getPath("userData"), "data");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// ---- network mode (off by default; one MAIN pc turns it on to share with the shop's PCs) ----
function networkFlagPath() { return path.join(app.getPath("userData"), "network-mode.on"); }
function isNetworkMode() { return fs.existsSync(networkFlagPath()); }
function setNetworkMode(on) {
  if (on) fs.writeFileSync(networkFlagPath(), "1");
  else fs.rmSync(networkFlagPath(), { force: true });
}

// This machine's LAN IPv4 (skip loopback, link-local 169.254.x, and virtual/VPN adapters).
function getLocalIPv4() {
  const found = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    if (/virtual|vmware|hyper-v|loopback|vethernet|docker|wsl|vpn|tap|tun/i.test(name)) continue;
    for (const a of addrs || []) {
      if (a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254.")) found.push(a.address);
    }
  }
  return found.find((ip) => ip.startsWith("192.168.")) || found.find((ip) => ip.startsWith("10.")) || found[0] || null;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
  });
}

// Prefer a stable port (so the LAN address stays the same), else any free one.
function getPreferredPort(pref) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(getFreePort()));
    srv.listen(pref, "0.0.0.0", () => { srv.close(() => resolve(pref)); });
  });
}

function waitForHealth(port, timeoutMs = 60000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get({ host: "127.0.0.1", port, path: "/api/health", timeout: 2500 }, (res) => {
        res.resume();
        if (res.statusCode === 200) return resolve();
        retry();
      });
      req.on("error", retry);
      req.on("timeout", () => { req.destroy(); retry(); });
    };
    const retry = () => {
      if (Date.now() - started > timeoutMs) reject(new Error("server did not become ready in time"));
      else setTimeout(attempt, 500);
    };
    attempt();
  });
}

async function startServer() {
  const dir = serverDir();
  const serverJs = path.join(dir, "server.js");
  if (!fs.existsSync(serverJs)) throw new Error(`server bundle missing at ${serverJs}`);

  const network = isNetworkMode();
  serverPort = network ? await getPreferredPort(8420) : await getFreePort();
  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: "1",
    NODE_ENV: "production",
    PORT: String(serverPort),
    // Network mode binds to all interfaces so other shop PCs can reach this one over the LAN;
    // otherwise localhost-only (nothing else can connect). Either way the window uses loopback.
    HOSTNAME: network ? "0.0.0.0" : "127.0.0.1",
    PGLITE_DIR: path.join(dataDir(), "pglite-data"),
    AUTH_SECRET_FILE: path.join(dataDir(), ".auth-secret"),
    SEED_DEMO: "false",
    MOADIAN_MODE: process.env.MOADIAN_MODE || "stub",
  };

  serverProc = spawn(process.execPath, [serverJs], { cwd: dir, env, stdio: ["ignore", "pipe", "pipe"] });
  serverProc.stdout.on("data", (d) => console.log("[server]", String(d).trim()));
  serverProc.stderr.on("data", (d) => console.error("[server]", String(d).trim()));
  serverProc.on("exit", (code) => {
    serverProc = null;
    if (code && !app.isQuitting) console.error(`server exited unexpectedly (${code})`);
  });

  await waitForHealth(serverPort);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280, height: 860, minWidth: 1024, minHeight: 700,
    backgroundColor: "#0b1020", title: "Euphoria", show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, preload: path.join(__dirname, "preload.js") },
  });
  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.loadURL(`http://127.0.0.1:${serverPort}/`); // the MAIN pc always uses loopback
  mainWindow.on("closed", () => { mainWindow = null; });
}

// After launch in network mode, tell the owner the address the other computers should open.
function showNetworkInfo() {
  const ip = getLocalIPv4();
  if (!ip) {
    dialog.showMessageBox(mainWindow, {
      type: "warning", message: "حالت شبکه روشن است، اما آدرس شبکه پیدا نشد.",
      detail: "مطمئن شوید این کامپیوتر به وای‌فای یا شبکه فروشگاه وصل است.",
    });
    return;
  }
  const url = `http://${ip}:${serverPort}`;
  dialog.showMessageBox(mainWindow, {
    type: "info", message: "حالت شبکه روشن است",
    detail: `کامپیوترها و موبایل‌های دیگر فروشگاه، این آدرس را در مرورگر باز کنند:\n\n${url}\n\nاین کامپیوتر (کامپیوتر اصلی) باید در ساعات کاری روشن بماند.\nاگر فایروال ویندوز پرسید، گزینه Allow (اجازه دادن) را بزنید.`,
    buttons: ["تأیید", "کپی آدرس"], defaultId: 0,
  }).then((r) => { if (r.response === 1) clipboard.writeText(url); });
}

async function toggleNetworkMode() {
  const turningOn = !isNetworkMode();
  setNetworkMode(turningOn);
  const r = await dialog.showMessageBox(mainWindow, {
    type: "info",
    message: turningOn ? "حالت شبکه روشن شد (این کامپیوتر = کامپیوتر اصلی)" : "حالت شبکه خاموش شد",
    detail: "برای اعمال تغییر، برنامه باید دوباره راه‌اندازی شود.",
    buttons: ["راه‌اندازی مجدد", "بعداً"], defaultId: 0,
  });
  if (r.response === 0) { app.isQuitting = true; if (serverProc) serverProc.kill(); app.relaunch(); app.exit(0); }
  else buildMenu();
}

// ---- Backup / Restore: copy the whole database folder, since PGlite is just files on disk. ----
function tsStamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}`;
}

async function backupNow() {
  const src = path.join(dataDir(), "pglite-data");
  if (!fs.existsSync(src)) { dialog.showMessageBox(mainWindow, { message: "هنوز داده‌ای برای پشتیبان‌گیری نیست." }); return; }
  const pick = await dialog.showOpenDialog(mainWindow, { title: "محل ذخیره پشتیبان", properties: ["openDirectory", "createDirectory"] });
  if (pick.canceled || !pick.filePaths[0]) return;
  const dest = path.join(pick.filePaths[0], `euphoria-backup-${tsStamp()}`);
  fs.cpSync(src, dest, { recursive: true });
  const open = await dialog.showMessageBox(mainWindow, { type: "info", message: "پشتیبان با موفقیت ساخته شد.", detail: dest, buttons: ["تأیید", "باز کردن پوشه"], defaultId: 0 });
  if (open.response === 1) shell.openPath(dest);
}

async function restoreFromBackup() {
  const pick = await dialog.showOpenDialog(mainWindow, { title: "انتخاب پوشه پشتیبان", properties: ["openDirectory"] });
  if (pick.canceled || !pick.filePaths[0]) return;
  const chosen = pick.filePaths[0];
  if (!fs.existsSync(path.join(chosen, "PG_VERSION")) && !fs.existsSync(path.join(chosen, "base"))) {
    dialog.showErrorBox("پشتیبان نامعتبر", "این پوشه یک پشتیبان معتبر دیتابیس نیست.");
    return;
  }
  const confirm = await dialog.showMessageBox(mainWindow, {
    type: "warning", buttons: ["انصراف", "بازیابی و راه‌اندازی مجدد"], defaultId: 0, cancelId: 0,
    message: "بازیابی پشتیبان", detail: "داده‌های فعلی با این پشتیبان جایگزین می‌شود و برنامه دوباره راه‌اندازی می‌شود.",
  });
  if (confirm.response !== 1) return;
  app.isQuitting = true;
  if (serverProc) serverProc.kill();
  // Safe swap: keep the current data as .bak until the restore succeeds, so a corrupt/interrupted
  // backup can never destroy the shop's live data. Roll back on any error.
  const target = path.join(dataDir(), "pglite-data");
  const bak = `${target}.bak`;
  try {
    fs.rmSync(bak, { recursive: true, force: true });
    if (fs.existsSync(target)) fs.renameSync(target, bak);
    fs.cpSync(chosen, target, { recursive: true });
    fs.rmSync(bak, { recursive: true, force: true }); // restore worked; drop the safety copy
  } catch (err) {
    try { fs.rmSync(target, { recursive: true, force: true }); if (fs.existsSync(bak)) fs.renameSync(bak, target); } catch { /* */ }
    dialog.showErrorBox("بازیابی ناموفق", "داده‌های قبلی شما حفظ شد. " + String(err && err.message ? err.message : err));
    app.isQuitting = false;
    return;
  }
  app.relaunch();
  app.exit(0);
}

// ---- Automatic scheduled backup (e.g. every 3 days) to a folder the owner picks ----
function backupConfigPath() { return path.join(app.getPath("userData"), "backup-config.json"); }
function loadBackupConfig() {
  try { return JSON.parse(fs.readFileSync(backupConfigPath(), "utf8")); }
  catch { return { folder: null, intervalDays: 3, lastBackup: 0 }; }
}
function saveBackupConfig(c) { fs.writeFileSync(backupConfigPath(), JSON.stringify(c)); }

function runAutoBackup() {
  const cfg = loadBackupConfig();
  if (!cfg.folder || !cfg.intervalDays) return false;
  const src = path.join(dataDir(), "pglite-data");
  if (!fs.existsSync(src)) return false;
  try {
    fs.mkdirSync(cfg.folder, { recursive: true });
    fs.cpSync(src, path.join(cfg.folder, `euphoria-auto-${tsStamp()}`), { recursive: true });
    cfg.lastBackup = Date.now();
    saveBackupConfig(cfg);
    // keep only the most recent 14 automatic backups
    const autos = fs.readdirSync(cfg.folder).filter((n) => n.startsWith("euphoria-auto-")).sort();
    while (autos.length > 14) fs.rmSync(path.join(cfg.folder, autos.shift()), { recursive: true, force: true });
    return true;
  } catch (e) { console.error("auto-backup failed:", e); return false; }
}

function isBackupDue() {
  const cfg = loadBackupConfig();
  if (!cfg.folder || !cfg.intervalDays) return false;
  return (Date.now() - (cfg.lastBackup || 0)) / 86400000 >= cfg.intervalDays;
}

function startBackupScheduler() {
  const tick = () => { if (isBackupDue()) runAutoBackup(); };
  setTimeout(tick, 8000);                       // shortly after launch
  backupTimer = setInterval(tick, 60 * 60 * 1000); // and hourly while the PC is on
}

async function chooseBackupFolder() {
  const pick = await dialog.showOpenDialog(mainWindow, { title: "پوشه پشتیبان خودکار", properties: ["openDirectory", "createDirectory"] });
  if (pick.canceled || !pick.filePaths[0]) return;
  const cfg = loadBackupConfig();
  cfg.folder = pick.filePaths[0];
  saveBackupConfig(cfg);
  const ok = runAutoBackup(); // take one immediately so they see it work
  buildMenu();
  dialog.showMessageBox(mainWindow, {
    type: "info", message: "پشتیبان خودکار تنظیم شد.",
    detail: `پوشه: ${cfg.folder}\nهر ${cfg.intervalDays} روز یک‌بار پشتیبان گرفته می‌شود (وقتی این کامپیوتر روشن است).${ok ? "\n\nیک پشتیبان همین حالا ساخته شد." : ""}`,
  });
}

function setBackupInterval(days) { const c = loadBackupConfig(); c.intervalDays = days; saveBackupConfig(c); buildMenu(); }

// ---- Licensing: the app only runs with a valid license key (one per business, signed by the
// vendor's private key and verified offline). Stored in AppData after activation. ----
function licensePath() { return path.join(app.getPath("userData"), "license.key"); }
function readLicense() { try { return fs.readFileSync(licensePath(), "utf8").trim(); } catch { return null; } }
function checkLicense() { return verifyLicense(readLicense()); }

function showLicenseWindow() {
  licenseWindow = new BrowserWindow({
    width: 600, height: 580, resizable: false, backgroundColor: "#0b1020", title: "فعال‌سازی Euphoria",
    webPreferences: { contextIsolation: true, nodeIntegration: false, preload: path.join(__dirname, "preload.js") },
  });
  licenseWindow.setMenuBarVisibility(false);
  licenseWindow.loadFile(path.join(__dirname, "license.html"));
  licenseWindow.on("closed", () => { licenseWindow = null; });
}

function buildMenu() {
  const cfg = loadBackupConfig();
  const last = cfg.lastBackup ? new Date(cfg.lastBackup).toLocaleString("fa-IR") : "هنوز انجام نشده";
  const template = [
    {
      label: "برنامه",
      submenu: [
        { label: "پشتیبان‌گیری دستی...", click: backupNow },
        { label: "بازیابی از پشتیبان...", click: restoreFromBackup },
        {
          label: "پشتیبان خودکار",
          submenu: [
            { label: cfg.folder ? `پوشه: ${cfg.folder}` : "انتخاب پوشه پشتیبان...", click: chooseBackupFolder },
            { label: `آخرین پشتیبان: ${last}`, enabled: false },
            { type: "separator" },
            { label: "هر روز", type: "radio", checked: cfg.intervalDays === 1, click: () => setBackupInterval(1) },
            { label: "هر ۳ روز", type: "radio", checked: cfg.intervalDays === 3, click: () => setBackupInterval(3) },
            { label: "هر هفته", type: "radio", checked: cfg.intervalDays === 7, click: () => setBackupInterval(7) },
          ],
        },
        { type: "separator" },
        { label: "حالت شبکه (چند کامپیوتر)", type: "checkbox", checked: isNetworkMode(), click: toggleNetworkMode },
        { label: "نمایش آدرس شبکه...", enabled: isNetworkMode(), click: showNetworkInfo },
        { type: "separator" },
        { label: "بارگذاری مجدد", role: "reload" },
        { label: "تمام‌صفحه", role: "togglefullscreen" },
        { label: "خروج", role: "quit" },
      ],
    },
    {
      label: "ویرایش",
      submenu: [
        { role: "undo", label: "واگرد" }, { role: "redo", label: "ازنو" }, { type: "separator" },
        { role: "cut", label: "برش" }, { role: "copy", label: "کپی" }, { role: "paste", label: "چسباندن" },
        { role: "selectAll", label: "انتخاب همه" },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---- Single-instance: a second launch focuses the existing window instead of starting twice
// (two servers on the same data folder would fight over the single-writer database). ----
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
  });

  // License activation, called from the activation window (license.html via preload).
  ipcMain.handle("license:activate", (_e, key) => {
    const v = verifyLicense(String(key || "").trim());
    if (!v.ok) return { ok: false, reason: v.reason };
    try { fs.writeFileSync(licensePath(), String(key).trim()); }
    catch { return { ok: false, reason: "write" }; } // surface the failure instead of pretending it worked
    return { ok: true };
  });
  ipcMain.handle("app:restart", () => { app.isQuitting = true; if (serverProc) serverProc.kill(); app.relaunch(); app.exit(0); });

  app.whenReady().then(async () => {
    // Gate: without a valid license, show only the activation screen and stop.
    if (!checkLicense().ok) { showLicenseWindow(); return; }

    buildMenu();
    try {
      await startServer();
      createWindow();
      startBackupScheduler();
      if (isNetworkMode()) showNetworkInfo();
    } catch (err) {
      dialog.showErrorBox("خطا در راه‌اندازی", String(err && err.message ? err.message : err));
      app.quit();
    }
    app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", () => { app.isQuitting = true; if (backupTimer) clearInterval(backupTimer); if (serverProc) serverProc.kill(); });
}
