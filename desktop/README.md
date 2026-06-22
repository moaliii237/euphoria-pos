# Euphoria, Desktop Edition

This turns the Euphoria CRM into a normal Windows program. The shop owner double-clicks one
installer, gets an app with its own icon in the Start menu, and everything (the database
included) lives on **their** PC. There is no website and no central server, so there is nothing
on the internet for anyone to hack. That is the whole security idea.

---

## What's inside

- **`main.js`** is the desktop shell. It starts the app's web server in the background using
  Electron's own built-in Node (so the customer does **not** need to install Node or anything
  else), waits until the database is ready, then opens the window.
- **`preload.js`** is intentionally empty, so the page has no access to the computer.
- **`build/icon.svg` / `icon.png`** are the app icon.
- **`package.json`** is the Electron and electron-builder config that produces the Windows installer.

The actual application is the Next.js project in `../app`. The desktop build bundles a compiled
copy of it (`../app/.next/standalone`) inside the installer.

---

## Build the installer (you, the developer)

From the `desktop/` folder:

```
npm install            # one time: downloads Electron + the builder
npm run dist           # builds the app, then makes the installer
```

The finished installer appears at:

```
desktop\release\Euphoria-Setup-1.0.0.exe
```

Give that one `.exe` to the shop. Nothing else is needed.

> `npm run dist:dir` makes an unpacked copy in `release\win-unpacked\Euphoria.exe` for quick
> testing without building the full installer.

---

## Install on a shop's PC (you do this once per shop)

1. Copy `Euphoria-Setup-1.0.0.exe` to the PC and run it. It installs per-user (no admin needed)
   and adds a desktop + Start-menu shortcut.
2. Open Euphoria. The first time, it builds its database automatically.
3. Log in with the **developer (vendor) account** to provision the shop:
   - default username `dev`, password `dev1234`
   - To give each shop a different vendor password, build/install with the environment variables
     `EUPHORIA_DEV_USER` and `EUPHORIA_DEV_PASS` set before the first launch.
4. Go to **کاربران (Users)**, then **کاربر جدید**, and create the shop **owner** (نقش: مدیر).
5. Hand the owner their login. From now on the owner creates their own staff (accountant,
   salespeople). The owner cannot create another developer account, only you can.

---

## Where the data lives

Everything the shop enters is stored here on their machine:

```
C:\Users\<their-windows-user>\AppData\Roaming\Euphoria\data\
   pglite-data\     the whole database
   .auth-secret     this install's unique login-signing key
```

Because the signing key is unique per install, a login from one shop's copy can never be reused
on another.

---

## Backups (built into the app menu)

- **برنامه, then پشتیبان‌گیری از داده‌ها:** pick a folder (a USB stick, another drive) and the app
  copies the entire database there as `euphoria-backup-<date>`.
- **برنامه, then بازیابی از پشتیبان:** pick a backup folder, the app replaces the current data with
  it and restarts. (Tell the owner to back up weekly.)

---

## Optional: connect to a real tax (Moadian) relay later

The app runs in `stub` mode by default (it produces a believable fake tax id so everything works
offline). When the shop enrols in سامانه مودیان and has a relay provider key, set
`MOADIAN_MODE=relay` plus the relay URL/key and restart. No code change.
