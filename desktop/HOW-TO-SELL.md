# Euphoria, run it and sell it (step by step)

Everything here is done from the `desktop/` folder of the repo.

---

## Your master key (read this once, it's important)

`vendor-keys\private.pem` is your **master signing key**. Only this file can create valid licenses.
- **Keep it safe and private.** Copy it to a secure place (USB, password manager). Never send it to anyone.
- Anyone who has it can make unlimited free licenses. If you lose it, old licenses still work, but you
  can't make new ones without generating a new key + shipping an app update.
- It is **never** inside the installer you give customers (only the matching public key is).

---

## PART A: Run Euphoria on your own computer (first time)

1. **Make yourself a license** (open a terminal in the `desktop/` folder):
   ```
   node scripts/make-license.mjs "کاشی پدر"
   ```
   Copy the long license string it prints.

2. **Install the app:** double-click `release\Euphoria-Setup-1.0.0.exe`.
   - Windows shows a blue "Windows protected your PC" box (the app isn't code-signed). Click
     **More info**, then **Run anyway**. It installs in seconds (no admin needed) and adds a desktop icon.

3. **Open Euphoria.** The first screen asks for a license. **Paste your license string** and press
   **فعال‌سازی**. It restarts and opens the app.

4. **Log in** with the vendor account: username `dev`, password `dev1234`.
   Go to **کاربران**, then **کاربر جدید**, and create the shop **owner (مدیر)** account. From now on the owner
   logs in and creates their own staff.

---

## PART B: Sell and send it to another business

For each business you sell to:

1. **Make their license** (use their shop name):
   ```
   node scripts/make-license.mjs "نام فروشگاه مشتری"
   ```
   For a 1-year license instead of forever: `node scripts/make-license.mjs "نام فروشگاه" --days 365`.

2. **Send them two things** (keep them separate):
   - the installer `Euphoria-Setup-1.0.0.exe` (USB or Telegram, it's about 98 MB), and
   - their **license string** (Telegram/SMS).

3. **Install and activate** (you can do this on their PC, or guide them):
   run the installer, open Euphoria, paste the license, press فعال‌سازی.

4. **Provision them:** log in as `dev` / `dev1234`, create their **owner** account, hand the owner
   their login. The owner then creates their staff (accountant, salespeople).

5. **If they have several computers (network mode):** on their **MAIN pc** only:
   - menu **برنامه**, then **حالت شبکه (چند کامپیوتر)**, then restart when asked.
   - it shows an address like `http://192.168.1.50:8420` (with a copy button).
   - the other computers/phones, on the **same shop wifi**, open that address in a browser. Done.
   - keep the main PC on during shop hours.

6. **Turn on auto-backup:** menu **برنامه**, then **پشتیبان خودکار**, then **انتخاب پوشه** (a USB or second drive),
   then choose **هر ۳ روز**. It backs up automatically while the main PC is on.

---

## Static IP, so the network address never changes

In network mode the other computers connect to the main PC's address. So the main PC should keep the
**same** address. Two ways (pick one):

- **Easiest, on the wifi router** (recommended): open the router admin page, find
  **DHCP Reservation / Static Lease / رزرو IP**, and tie the main PC (by its name or MAC address) to a
  fixed IP such as `192.168.1.50`. It is a 2-minute one-time setting, and the main PC then always gets that IP.
- **Or on Windows:** Settings, Network and Internet, the adapter, IP assignment, **Manual**, then enter
  the IP, gateway, and DNS. This is more technical, so the router method is simpler.

Either way, the app always shows the **current** address under menu **نمایش آدرس شبکه**, so you can
re-check it any time.

---

## Notes
- Each business is a **separate, isolated copy**. Their data lives only on their own main PC and never
  touches another business.
- The license gate is enforced by the app shell; it stops casual copying and identifies each customer.
- The first-run SmartScreen warning disappears once you buy a code-signing certificate (optional, later).
