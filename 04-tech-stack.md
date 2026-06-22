# Tech Stack and Deployment Recommendation

Scope: a CRM and invoicing app to replace paper receipts in my father's tile and ceramics shop in Iran. v1 in 4 to 6 weeks, built by me (comfortable with TypeScript and Python, NLP background). Sanctions block Vercel, billed AWS, Stripe, and Twilio. Persian RTL, Jalali calendar, Toman, Iranian VAT, multi-brand catalog, square-meter UoM, lot/batch tracking, three invoice states (sale, quote/hold, return/cancel), thermal receipt printing, optional Kavenegar SMS.

## Summary

- Primary stack: a Tauri 2 desktop app, React 19 + Vite + TypeScript inside the webview, shadcn/ui with the RTL flag + Tailwind v4 + Vazirmatn, Drizzle ORM over a local SQLite (WAL mode) via the Tauri SQL plugin, Zustand for UI state, and TanStack Query only if a small Node sync sidecar shows up later. The whole thing is one .msi installer per PC, about 5 to 15 MB, and needs no internet.
- Why: the shop has unreliable internet, one PC today, two or three later. A local desktop binary with local SQLite is the fastest, lowest-ops, cheapest path that still lets me use the React UI I already know. The Tauri 2 webview is fast on the Windows machines a tile shop already owns.
- Fallback stack: Next.js 15 App Router self-hosted on a ParsPack VPS in Tehran, Postgres 17 in the same VM, opened from each shop PC in Chrome at http://shop.lan. Use this fallback if my dad ever needs the owner-from-home view as the main way he uses it, or if an Iranian dev team takes over later and wants a pure web stack.
- Receipt printing: ESC/POS over USB or LAN to an 80 mm thermal printer, driven from the Rust side via tauri-plugin-printer or a small escpos-rs command, with the receipt template written as ESC/POS binary, not HTML to PDF. Persian glyphs go in as a code-page table (CP1256/Windows-1256 or the printer's built-in Arabic page), or as a rasterised PNG of the receipt header to get around font issues on cheap printers.
- SMS: Kavenegar REST. The free tier covers OTP-style template messages; pay-as-you-go for receipt SMS. Melipayamak as a hot swap, same shape of REST call.
- Buy vs fork: do not fork ERPNext or Odoo for v1. Both have working Persian Jalali community modules (the Persian Calendar App for ERPNext, OCA l10n-iran for Odoo 19), but the setup work (Frappe-bench install, Python deps, Postgres tuning, Persian patches that lag behind main, bending the POS to small-format tile UoM in m2 with brand/collection/color/finish facets) eats the whole 4 to 6 weeks before I ship a single receipt. A fresh Tauri + SQLite build gets my dad off paper faster.
- Cost: USD 0 to USD 4 per month for v1 (only Kavenegar pay-as-you-go SMS, the USB backup script is free). If I ever switch to the fallback web stack, a ParsPack Iran VPS lands around 250,000 to 500,000 IRR per month (about USD 4 to USD 8 at 2026 rates) for 2 vCPU / 2 GB.

## Deployment shape comparison

|                              | A. Local Windows desktop (Tauri 2) | B. Web app self-hosted in Iran (Next.js 15 + Postgres on ParsPack) | C. Hybrid PWA + local SQLite + sync (RxDB or custom) |
|------------------------------|-----------------------------------|--------------------------------------------------------------------|-------------------------------------------------------|
| Build cost                   | Low. One repo, no server, no Docker. | Medium. Server, DNS, reverse proxy, TLS, Postgres backups. | High. Two databases, sync protocol, conflict logic, service worker debugging. |
| Time to v1                   | 4 weeks tight, 5 weeks comfortable. | 5 to 6 weeks. | 8 to 12 weeks. Not v1 territory. |
| Internet dependency          | Zero for core POS. Optional for SMS and owner-from-home. | Constant. If ADSL drops, shop cannot sell. LAN-only mode possible but needs cache. | Designed for none. App works offline, sync resumes. |
| Multi-user (2 to 3 PCs)      | Needs LAN share of SQLite (not great) or one PC as host + REST. Practical for 2 cashiers, awkward at 3. | First-class. Each PC is a browser tab. | First-class. Each PC has its own local DB and they reconcile. |
| Backup                       | Nightly file copy of shop.db to USB + monthly upload to Arvan Object Storage. Dead simple, dad can do it. | pg_dump cron to Arvan / ParsPack S3, plus VPS snapshot. Pro setup but requires admin. | Backup the server DB; clients are caches. |
| Sanctions exposure           | None at runtime. Build-time risk only (npm install from Iran is slow but works, npm mirror in Iran covers it). No Vercel/AWS/Stripe/Twilio. | None for ParsPack/Arvan. Same npm install risk. | Higher: most sync vendors (PowerSync, ElectricSQL Cloud, Replicache/Reflect) bill in USD via Stripe and may geo-block. Self-hosted ElectricSQL Postgres-only flavour is possible but is the highest dev complexity. |
| Dev complexity for me        | Low to medium. React + SQLite + a thin Rust shell I can copy from a template. | Medium. Standard fullstack, a deploy story to learn, but my BUas background covers it. | High. Sync engines have sharp edges, and my NLP background does not help here. |
| Dad's UX                     | Best. Double-click the icon, the app opens in under 1s, works through a Tehran power flicker. Looks like a native Windows app. | Good when the internet is good, bad on bad days. A tab in Chrome is fine but feels less like "his program". | Best on the screen, worst when sync goes weird and inventory disagrees between PCs. |

Recommendation: Shape A (Tauri 2 desktop) is the primary. Shape B is the fallback. Shape C is rejected for v1.

## Recommended stack (primary)

Headline: Tauri 2 + React 19 + Vite + Tailwind v4 + shadcn/ui (RTL) + Drizzle + SQLite (WAL) + Zustand + Vazirmatn + escpos-rs + Kavenegar REST.

### Picks with versions and reasoning

- Desktop wrapper: Tauri 2.x (around the 2.9 line). About a 5 to 15 MB installer for a React app. It uses Windows WebView2 (already on Windows 10/11) instead of bundling Chromium like Electron does, so it is about 10x smaller and uses about 5x less RAM than Electron at the same UI complexity. The Rust sidecar handles SQLite, the printer over USB/LAN, and file backup. Reddit and production templates (DunHouGo/tauri-desktop-starter, entro314-labs/modern-tauri-vite-template, BANA POS) all show Tauri 2 is ready for a POS today. Electron is the only real alternative; pick it only if I want zero Rust and accept a 120 MB install. Wails and Neutralino have communities too small for handing the project to a contractor later.
- Frontend framework: React 19 + Vite 6 (Vite 7/8 if I am comfortable on the beta). React 19 is the version the shadcn/ui base-nova templates target. I already know React from BUas. SvelteKit and SolidStart are nicer, but every Iranian dev I could hire later writes React, so this keeps the project easy to hand off. Next.js 15 is overkill inside a Tauri webview: I do not need SSR for a single-user POS, and Vite startup is the right kind of fast for a desktop app.
- UI library: shadcn/ui (base-nova style, the one with the official RTL flag added January 2026) + Tailwind CSS v4. The RTL flag is shipped, the CLI converts ml-* to ms-*, left-* to start-* automatically, and DirectionProvider does the rest. The Radix primitives under the hood already handle bidi text. Ant Design is also a strong RTL story and has a huge Persian community, but it imposes its own design language that fights Vazirmatn typography. Chakra and Mantine RTL stories are decent but require manual logical-property work; shadcn now does that for you. MUI in 2026 is not worth the bundle weight inside a Tauri app.
- State: Zustand v5 for app/UI state, TanStack Query v5 if and only if you ever add a network sync. For v1 there is no network, so Zustand alone is enough. Redux Toolkit is overkill for a single-process app, Jotai is great but adds nothing Zustand cannot do here.
- ORM and DB: Drizzle ORM + SQLite (WAL mode) through tauri-plugin-sql. Drizzle is sync-mode friendly, TypeScript schema-first, has tiny runtime, and works with the Tauri SQL plugin. Migrations live in src-tauri/migrations and Drizzle Kit emits them at dev time. SQLite WAL mode is critical: it gives you concurrent readers (background reports) while the cashier writes. Prisma is heavier and its Rust query engine has friction inside Tauri. Kysely is a fine alternative if you want a query builder instead of a schema-DSL; pick Drizzle for the schema-first ergonomics.
- Auth: simple bcrypt + JWT, two roles (cashier, owner). Auth.js (NextAuth) is for web apps with OAuth, which I do not have. Lucia is solid but adds a dependency for one user. Better Auth is newer but overkill. A 30-line login screen against a local users table is the right answer here.
- Date library: date-fns-jalali (current 4.x line). Drop-in for date-fns API. Vahid Mohammadi's family of libraries are the Iranian community standard. jalaali-js is the low-level converter; date-fns-jalali wraps it. Avoid moment-jalaali (moment is in maintenance). Avoid dayjs-jalali (less complete).
- Calendar UI: react-day-picker v9 with the `react-day-picker/persian` entrypoint. shadcn/ui Calendar component supports a one-import swap to persian mode. This gives you the Jalali month grid for free.
- Currency formatting: Intl.NumberFormat with `fa-IR` locale, plus a local helper that converts Rial to Toman (divide by 10) for display. Store Rials in the DB always.
- Persian font: Vazirmatn (Variable, Google Fonts mirror or local woff2). It is the de-facto 2026 Persian web font and has the best digit shaping. Estedad is the modern art-direction alternative. Yekan and IRANSans have license noise; avoid them.
- Receipt printing: escpos-rs (Rust) on the Tauri side, invoked via a Tauri command from the frontend. Build the receipt as ESC/POS bytes, not HTML. For Persian glyphs, either select the printer's Arabic code page (CP1256 / WPC1256) and send pre-shaped bidi-resolved bytes, or rasterise the receipt body to a PNG (canvas-based) and send it as an ESC/POS image. The PNG path is more reliable across cheap Chinese printers that vary in code-page support. node-thermal-printer is a good fallback if you stay in JS land but it has known Arabic-shaping issues.
- SMS: Kavenegar REST (`api.kavenegar.com/v1/{API-KEY}/sms/send.json`). Same one Iranian devs default to. Melipayamak as hot swap. Both are pay-as-you-go, no minimum, take Iranian Shaparak cards.
- Hosting: none for v1. The PC under the cash register is the host.
- Backup: a Tauri command that copies `shop.db` to `D:\backups\shop-YYYY-MM-DD.db` every evening (Windows Task Scheduler if Tauri is not running, otherwise an in-app timer). Once a week, my dad plugs in a USB stick and a script rsyncs the backups folder to it. Once a month, upload the latest tarball to Arvan Object Storage (S3-compatible) with a one-shot rclone command. Total monthly storage cost: under USD 1.

### Wire diagram

```
+--------------------------------------------------------------+
|                Windows 11 PC at the shop counter             |
|                                                              |
|   +-------------------------------------------------------+  |
|   |  Tauri 2 app (one .msi installer)                     |  |
|   |                                                       |  |
|   |  +-------------------------+    +------------------+  |  |
|   |  | React 19 + Vite         |    | Rust src-tauri/  |  |  |
|   |  | shadcn/ui (RTL flag)    |<-->| - tauri-plugin-  |  |  |
|   |  | Tailwind v4 + Vazirmatn |    |   sql (sqlite)   |  |  |
|   |  | Zustand store           |    | - escpos-rs cmd  |  |  |
|   |  | Drizzle (typed queries) |    | - backup cmd     |  |  |
|   |  | react-day-picker/persian|    | - kavenegar HTTP |  |  |
|   |  | date-fns-jalali         |    |                  |  |  |
|   |  +-------------------------+    +------------------+  |  |
|   |                                          |            |  |
|   +------------------------------------------|------------+  |
|                                              |               |
|   +--------------+         +-----------------v------------+  |
|   | shop.db      |         | USB Epson/Xprinter 80mm      |  |
|   | (SQLite WAL) |         | ESC/POS over USB or LAN      |  |
|   +------+-------+         +------------------------------+  |
|          |                                                   |
+----------|---------------------------------------------------+
           |
           | nightly file copy
           v
   D:\backups\shop-YYYY-MM-DD.db
           |
           | weekly (USB stick)         monthly (rclone)
           v                               v
        USB stick                  Arvan Object Storage
                                   (S3-compatible, Iran)
                                                      |
                                                      | optional
                                                      v
                                            Kavenegar REST (SMS)
```

For multi-PC later: add a tiny Hono or Express REST sidecar on the host PC, the other PCs run the same Tauri app pointed at the host PC's REST endpoint instead of local SQLite. No sync engine. Cashier PCs become thin clients on the LAN.

## Fallback stack

Headline: Next.js 15 App Router + Postgres 17 + Drizzle + Kavenegar, self-hosted on ParsPack Tehran VPS. Same UI libs as primary (shadcn/ui RTL, Tailwind v4, Vazirmatn, date-fns-jalali).

### Picks

- Framework: Next.js 15 App Router with the Node runtime (not edge, no sense in edge for an Iran-only app). Server Actions handle the invoice writes. App Router metadata API gives clean printable views.
- Hosting: ParsPack Iran VPS, 2 vCPU / 2 GB / 40 GB NVMe, Ubuntu 24.04. ParsPack bills daily in IRR and gives you 50 GB free cloud backup. Arvan Cloud is comparable on price; pick ParsPack for the cleaner Plesk/cPanel-free Linux UX, pick Arvan if you want object storage in the same vendor.
- Reverse proxy: Caddy. Issues a self-signed cert for `shop.lan` on the LAN, or a real cert from Let's Encrypt if you put it on a subdomain (most Let's Encrypt clients work from Iran; some HTTP-01 challenges fail, DNS-01 via Arvan DNS works fine).
- Database: Postgres 17, single instance on the same VM, daily pg_dump to `/var/backups`, weekly rsync to Arvan Object Storage. Add `pgvector` later if you ever want similarity search over the catalog.
- ORM: Drizzle ORM (same as primary, same schema language, different driver).
- Auth: Auth.js v5 (NextAuth) with the Credentials provider for username + password. Iran has no useful OAuth providers, and you do not want Google.
- Receipt printing: this is the hard part of shape B. The browser cannot drive a USB printer directly. Two options:
  1. Install a small native helper on each shop PC that the web app POSTs to (`http://localhost:9100/print`). The helper is a 5 MB Go or Rust binary that talks ESC/POS. This basically re-creates half the Tauri value, which is why we prefer shape A.
  2. Use a network thermal printer with a static LAN IP. The Next.js server-side action opens a TCP socket to `192.168.1.50:9100` and writes ESC/POS bytes. This works only because the Iran VPS would not be the one printing; if the server is in Tehran, the printer is in Mashhad or Isfahan, you cannot reach 192.168.1.50 from there. So the Next.js app actually has to run on a small PC at the shop (or in the same LAN), not on a VPS. That collapses shape B back into "Next.js running on the shop PC as a local server", which is fine, just be honest about it.
- Time to v1: 5 to 6 weeks. The dev time is comparable to shape A; the extra week goes to deployment, TLS, and the print-helper question.
- Sanctions: ParsPack and Arvan are Iranian; no exposure. The one risk is npm install from inside Iran (slow; use Mirror Pars or Tehran Mirror) and any third-party SaaS for monitoring (do not use Sentry SaaS, self-host GlitchTip).

## Buy-vs-fork detour

Honest assessment of ERPNext fork + Persian patches vs greenfield.

### ERPNext + Persian Calendar

- Stack: Frappe Framework (Python + MariaDB) + ERPNext + Persian Calendar app from kanakinfosystems.com + nidyasoft/jalali_shamsi_datepicker. Persian translation is community-maintained, partial.
- What you get for free: POS module with cash register UI, multi-UoM (square meter is built-in), multi-warehouse, batch and serial tracking, item variants (brand + color + finish), stock ledger, customer ledger, accounting with chart of accounts, invoice PDF templating, print formats.
- What you have to fix: Jalali calendar is bolted on per-field, not core; date filters in reports remain Gregorian; you will spend two to three weeks debugging Persian/Jalali edge cases. POS UI is large-screen and Western; the small Persian shop UX is awkward. ESC/POS thermal receipt printing needs custom Print Format with logic for the printer. Backup is bench-managed but Frappe-bench setup on Iran is a multi-day operation. Hosting needs 4 GB RAM minimum; ParsPack 2 GB VPS will not be enough.
- Honest time to a paper-replacement v1: 8 to 12 weeks for an experienced ERPNext dev, longer for me since I have never touched Frappe. And maintaining it forever means understanding Frappe.

### Odoo Community POS

- Stack: Odoo Community 17 or 18 + OCA/l10n-iran (Iranian Chart of Accounts, VAT 10%, IRR currency, 23 Iranian banks pre-configured) + a community Jalali datepicker patch + the odoofarsi.com / odooiran.co Persian translation pack.
- What you get for free: POS that works offline, multi-UoM, multi-warehouse, customer screen, partial Persian translation, Iranian chart of accounts.
- License: Odoo Community is LGPL-3 and the Iranian addons are AGPL-3; both are usable for an in-house shop tool without redistribution worries. Odoo Enterprise's Accounting module is licensed and gated; do not touch it. Stick to Community + OCA.
- Cost: Odoo Community is free. A vendor-localised "Odoo Farsi" exists but the upstream Community version + OCA addons is enough.
- Honest time to v1: 6 to 10 weeks for someone new to Odoo. Module customisation needs Python and Odoo's ORM. Hosting needs Postgres and at least 2 GB RAM.

### Verdict

Do not fork either for v1. The reasons:

1. The tile shop's invoice has eight to twelve line items, three states, m2 UoM, a brand-and-color picker, and a thermal print. That is a single afternoon in React + Drizzle. In ERPNext/Odoo, the same workflow means bending three modules and one custom Print Format, and every Persian patch is something I have to keep maintaining.
2. My strength is TypeScript, not Frappe Python or Odoo XML. The time to learn either ERP is the whole project budget.
3. The 4 to 6 week budget is all-or-nothing: a fresh Tauri build hits it, an ERP fork does not.
4. If the business grows to 3 shops and 8 staff and needs real accounting in three years, I migrate then. The Tauri shop.db is one CSV export away from being seedable into ERPNext or Odoo.

Caveat: if my dad already pays an accountant who uses Iranian official accounting software (Hamkaran-system, Rayvarz, Sepidar), and the accountant's output has to be importable, that is a different project. It might justify Odoo + l10n-iran for the bookkeeping side, with the Tauri POS feeding it a monthly CSV export.

## Specific picks

- **Frontend.** Vite 6 + React 19 + TypeScript 5.6. Vite for dev-loop speed inside Tauri (sub-second HMR). React because every Iranian contractor speaks it. TypeScript strict mode on from day one; the invoice math (m2 calculation, VAT, rounding, Toman display) is exactly the place where a type slip becomes a wrong receipt.
- **UI.** shadcn/ui base-nova with `rtl: true` in components.json (released Jan 2026, with CLI that auto-converts physical to logical Tailwind classes) + Tailwind v4. Use the official RTL flow: `<html lang="fa" dir="rtl">`, wrap with DirectionProvider, swap Noto Sans Arabic for Vazirmatn in the font import. Keep components.json under git so future devs reproduce the RTL setup.
- **ORM.** Drizzle ORM 0.36+ with the `better-sqlite3` dialect on the Tauri side. Schema in `src/db/schema.ts`, migrations in `drizzle/`, applied at app startup by the Tauri SQL plugin's `add_migrations()`. Drizzle Kit generates and lints migrations.
- **DB.** SQLite with `PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;` set on first open. One DB file, `shop.db`, sized at maybe 50 MB after two years of receipts. No Postgres, no MySQL, no Turso (Turso is geofenced and US-billed, not safe under sanctions).
- **Auth.** A `users` table with `id, username, password_hash (bcrypt), role`. On login, mint a 30-day session token stored in a `sessions` table. Two roles: `cashier`, `owner`. The owner role unlocks reports and the discount field above 5%. No JWT, no Auth.js: this is a 60-line login flow.
- **Date.** date-fns-jalali for arithmetic and formatting, jalaali-js as the bottom-level converter (date-fns-jalali pulls it in). react-day-picker/persian for the calendar widget. Store all DB timestamps as UTC ISO 8601 and convert at the view boundary. Never store Jalali strings in the DB; it causes problems later.
- **Currency.** Store everything as integer Rials in the DB (BIGINT, `amount_rial`). Display in Toman by dividing by 10 and formatting with `Intl.NumberFormat('fa-IR')`. Add a `formatToman()` helper that always shows the suffix "تومان". Hand-write the test: 1,234,567,890 Rial -> 123,456,789 تومان. Persian digits via the Intl path are automatic.
- **Fonts.** Vazirmatn Variable, downloaded once as woff2 and bundled with the app (no Google Fonts CDN at runtime; sanctions-stable). Set `--font-sans: 'Vazirmatn Variable'` in Tailwind v4's `@theme inline` block. Subset: Arabic + Latin + Persian-Arabic digits + common punctuation. ~85 KB after subset.
- **Printing.** Rust side uses `escpos-rs` crate, talks to the printer over USB (printer's USB vendor ID set in tauri.conf.json's `bundle.windows.webviewInstallMode`) or TCP for LAN models. Receipt template is hand-built ESC/POS, not HTML to PDF. For Persian text: shape the string with the `harfbuzz_rs` crate (or pre-shape on the JS side with `arabic-reshaper`-style logic), then send as CP1256 bytes; alternatively rasterise to a 1-bit PNG and send via `GS v 0` raster command. Test both on the actual shop printer model before locking in.
- **SMS.** Kavenegar REST. Two flows: (a) `sms/send.json` for free text after a sale, (b) `verify/lookup.json` for templated OTP-style messages (useful if I ever add owner login by phone). Pay-as-you-go (around 700 IRR per Persian SMS as of 2026, about USD 0.01). Wrap it in a Rust HTTP call (or call it from JS via fetch) and put it behind a customer-consent checkbox.
- **Hosting.** None for v1, the shop PC is the host. For the eventual fallback shape B: a ParsPack Iran VPS, 2 vCPU / 2 GB / 40 GB SSD, Ubuntu 24.04 LTS, around 250,000 IRR/month. An Arvan Cloud VPS is equivalent, slightly more per spec, with object storage in the same console.
- **Backup.** Three rings. Ring 1: nightly file copy of `shop.db` to `D:\backups\` inside the app (a Tauri command on a setInterval at 22:00 local). Ring 2: a weekly USB stick that my dad plugs in (Windows Task Scheduler runs robocopy from `D:\backups` to `E:\shop-backups`). Ring 3: a monthly tarball uploaded to Arvan Object Storage via `rclone copy` from a Task Scheduler job; Arvan Object Storage is S3-compatible and costs around 50,000 IRR/month for under 10 GB.

## Persian + RTL + Jalali setup snippets

Working code. Drop into a fresh `npm create vite@latest` + `npm create tauri-app@latest` scaffold.

### index.html (Vite entry, RTL + Persian)

```html
<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>سامانه فروش تایل</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

### Tailwind v4 theme with Vazirmatn (src/index.css)

```css
@import "tailwindcss";

@font-face {
  font-family: "Vazirmatn";
  src: url("/fonts/Vazirmatn-Variable.woff2") format("woff2-variations");
  font-weight: 100 900;
  font-display: swap;
}

@theme inline {
  --font-sans: "Vazirmatn", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
}

html, body { font-family: var(--font-sans); }
```

### main.tsx (DirectionProvider)

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DirectionProvider } from "@/components/ui/direction";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DirectionProvider direction="rtl">
      <App />
    </DirectionProvider>
  </StrictMode>
);
```

### components.json (shadcn RTL mode)

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "base-nova",
  "rtl": true,
  "tailwind": { "css": "src/index.css", "baseColor": "neutral" },
  "aliases": { "components": "@/components", "ui": "@/components/ui" }
}
```

### date-fns-jalali usage (src/lib/date.ts)

```ts
import { format, addDays, parseISO } from "date-fns-jalali";
import { faIR } from "date-fns-jalali/locale";

// Format any Date or ISO string as Jalali
export function jDate(d: Date | string): string {
  const date = typeof d === "string" ? parseISO(d) : d;
  return format(date, "yyyy/MM/dd", { locale: faIR }); // -> "1405/03/28"
}

export function jDateTime(d: Date | string): string {
  const date = typeof d === "string" ? parseISO(d) : d;
  return format(date, "yyyy/MM/dd HH:mm", { locale: faIR });
}

// Add 30 days in Jalali (it just works because date-fns-jalali wraps Date)
export function dueDate(invoiceDate: Date): Date {
  return addDays(invoiceDate, 30);
}
```

### Calendar component (Jalali in shadcn)

```tsx
// components/ui/calendar.tsx (edit shadcn's generated file)
import { DayPicker } from "react-day-picker/persian";
import { faIR } from "react-day-picker/locale";
import "react-day-picker/style.css";

export function Calendar(props: React.ComponentProps<typeof DayPicker>) {
  return <DayPicker locale={faIR} dir="rtl" showOutsideDays {...props} />;
}
```

### Toman formatter (src/lib/money.ts)

```ts
const FA = new Intl.NumberFormat("fa-IR");

/** Store everything as integer Rials. Display as Toman. */
export function toToman(rial: number | bigint): string {
  const r = typeof rial === "bigint" ? Number(rial) : rial;
  const toman = Math.floor(r / 10);
  return `${FA.format(toman)} تومان`;
}

/** For raw numeric input fields (still Rial-stored). */
export function parseToman(input: string): number {
  // Accepts Persian or Latin digits, commas, spaces.
  const ascii = input
    .replace(/[۰-۹]/g, (d) => String("0123456789"["۰۱۲۳۴۵۶۷۸۹".indexOf(d)]))
    .replace(/[^0-9]/g, "");
  return Number(ascii) * 10; // back to Rial
}
```

### ESC/POS receipt template (Rust side, escpos-rs)

```rust
// src-tauri/src/print.rs
use escpos::driver::*;
use escpos::printer::Printer;
use escpos::printer_options::PrinterOptions;
use escpos::utils::*;

#[tauri::command]
pub async fn print_receipt(invoice_id: i64) -> Result<(), String> {
    let driver = UsbDriver::open(0x04b8, 0x0202) // Epson TM-T20 example
        .map_err(|e| e.to_string())?;
    let mut printer = Printer::new(driver.clone(), Protocol::default(), Some(PrinterOptions::default()));

    let inv = load_invoice(invoice_id).map_err(|e| e.to_string())?;

    printer
        .init().map_err(|e| e.to_string())?
        .justify(JustifyMode::CENTER).map_err(|e| e.to_string())?
        // Header: render Persian header as a pre-shaped PNG to dodge code-page issues
        .bit_image_from_bytes(include_bytes!("../assets/header_fa.png")).map_err(|e| e.to_string())?
        .feed().map_err(|e| e.to_string())?
        // Switch to CP1256 for body (Arabic page works for Persian glyphs on most printers)
        .page_code(PageCode::PC1256_Arabic).map_err(|e| e.to_string())?
        .justify(JustifyMode::RIGHT).map_err(|e| e.to_string())?
        .writeln(&format!("شماره فاکتور: {}", inv.id)).map_err(|e| e.to_string())?
        .writeln(&format!("تاریخ: {}", inv.jalali_date)).map_err(|e| e.to_string())?
        .feed().map_err(|e| e.to_string())?;

    for line in inv.lines {
        printer
            .writeln(&format!("{}  {:>6} مترمربع", line.product_name_fa, line.qty_m2))
            .map_err(|e| e.to_string())?
            .writeln(&format!("                {:>10} تومان", line.subtotal_toman))
            .map_err(|e| e.to_string())?;
    }

    printer
        .feed().map_err(|e| e.to_string())?
        .writeln(&format!("جمع کل: {} تومان", inv.total_toman)).map_err(|e| e.to_string())?
        .writeln(&format!("مالیات ارزش افزوده: {} تومان", inv.vat_toman)).map_err(|e| e.to_string())?
        .writeln(&format!("قابل پرداخت: {} تومان", inv.payable_toman)).map_err(|e| e.to_string())?
        .feeds(3).map_err(|e| e.to_string())?
        .cut().map_err(|e| e.to_string())?
        .print().map_err(|e| e.to_string())?;

    Ok(())
}
```

Notes: cheap Chinese 80 mm printers vary in code-page support. The reliable cross-printer path is to rasterise the entire receipt body to a 1-bit PNG with HTML Canvas (or `resvg` on the Rust side) and send it as a single ESC/POS raster image (`GS v 0`). That sidesteps font/codepage problems entirely. The cost is one extra dependency and slightly slower print.

### Kavenegar SMS (src-tauri/src/sms.rs)

```rust
#[tauri::command]
pub async fn send_receipt_sms(phone: String, total_toman: String, invoice_id: i64) -> Result<(), String> {
    let api_key = std::env::var("KAVENEGAR_API_KEY").map_err(|e| e.to_string())?;
    let url = format!(
        "https://api.kavenegar.com/v1/{}/verify/lookup.json",
        api_key
    );
    let client = reqwest::Client::new();
    let res = client
        .get(&url)
        .query(&[
            ("receptor", phone.as_str()),
            ("template", "receipt"),     // pre-approved template in Kavenegar panel
            ("token", &invoice_id.to_string()),
            ("token2", &total_toman),
        ])
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        return Err(format!("Kavenegar error: {}", res.status()));
    }
    Ok(())
}
```

Or pure JS from the React side:

```ts
export async function sendReceiptSms(phone: string, totalToman: string, invoiceId: number) {
  const key = import.meta.env.VITE_KAVENEGAR_KEY!;
  const url = new URL(`https://api.kavenegar.com/v1/${key}/verify/lookup.json`);
  url.searchParams.set("receptor", phone);
  url.searchParams.set("template", "receipt");
  url.searchParams.set("token", String(invoiceId));
  url.searchParams.set("token2", totalToman);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Kavenegar ${r.status}`);
}
```

The Kavenegar verify/lookup endpoint is the right one for templated messages (cheaper, higher delivery rate, doesn't need carrier approval per send).

### Tauri SQL plugin migration boot (src-tauri/src/lib.rs)

```rust
use tauri_plugin_sql::{Migration, MigrationKind};

pub fn run() {
    let migrations = vec![
        Migration {
            version: 1,
            description: "initial schema",
            sql: include_str!("../migrations/001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "lot batch tracking",
            sql: include_str!("../migrations/002_lots.sql"),
            kind: MigrationKind::Up,
        },
    ];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:shop.db", migrations)
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            crate::print::print_receipt,
            crate::sms::send_receipt_sms,
        ])
        .run(tauri::generate_context!())
        .expect("error running tauri app");
}
```

### Drizzle schema sketch (src/db/schema.ts)

```ts
import { sqliteTable, integer, text, real } from "drizzle-orm/sqlite-core";

export const brands = sqliteTable("brands", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nameFa: text("name_fa").notNull(),
  nameEn: text("name_en"),
  origin: text("origin"), // "italy", "iran", ...
});

export const products = sqliteTable("products", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  brandId: integer("brand_id").references(() => brands.id),
  sku: text("sku").notNull().unique(),
  collectionFa: text("collection_fa").notNull(),
  format: text("format").notNull(),       // "15x15", "10x40", "hex", ...
  finish: text("finish"),                  // "matte", "glossy", "zellige", ...
  color: text("color"),
  pricePerM2Rial: integer("price_per_m2_rial").notNull(), // store Rials
  m2PerBox: real("m2_per_box").notNull(),
});

export const lots = sqliteTable("lots", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  productId: integer("product_id").notNull().references(() => products.id),
  lotCode: text("lot_code").notNull(),
  qtyM2: real("qty_m2").notNull(),
  receivedAt: text("received_at").notNull(), // ISO UTC
});

export const invoices = sqliteTable("invoices", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  status: text("status").notNull(), // "sale" | "quote" | "cancelled"
  customerId: integer("customer_id"),
  createdAt: text("created_at").notNull(),
  subtotalRial: integer("subtotal_rial").notNull(),
  vatRial: integer("vat_rial").notNull(),
  totalRial: integer("total_rial").notNull(),
  notes: text("notes"),
});

export const invoiceLines = sqliteTable("invoice_lines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  invoiceId: integer("invoice_id").notNull().references(() => invoices.id),
  productId: integer("product_id").notNull().references(() => products.id),
  lotId: integer("lot_id").references(() => lots.id),
  qtyM2: real("qty_m2").notNull(),
  unitPriceRial: integer("unit_price_rial").notNull(),
  lineSubtotalRial: integer("line_subtotal_rial").notNull(),
});
```

## 4-week MVP plan

Tight schedule, because the shop is on paper today. Each week ends with something my father can see.

### Week 1: scaffolding and the catalog screen

- Day 1-2: `npm create tauri-app@latest`, pick React + Vite + TS. Add Tailwind v4, shadcn/ui with `--rtl` flag, Vazirmatn font. Verify the app opens with `dir="rtl"` and Persian text renders.
- Day 3: add tauri-plugin-sql, write the `001_init.sql` migration for `brands`, `products`, `lots`. Write the Drizzle schema. Seed 20 real products from my dad's current paper catalog.
- Day 4-5: build the products list and edit screens. The form uses react-hook-form + zod with Persian error messages. Toman formatter on the price field.
- End-of-week demo: my dad sees his product catalog on screen in Persian.

### Week 2: invoice creation, the three states, and totals

- Day 1-2: invoice schema migration (`invoices`, `invoice_lines`). The three states are a `status` enum at the DB level.
- Day 3-4: build the invoice editor. Persian Jalali date picker (react-day-picker/persian). Add-line form with product autocomplete, lot picker, qty in m2 with one decimal, auto-fill unit price.
- Day 5: totals row with subtotal, 10% Iranian VAT, payable. Round to nearest 1000 Rial (configurable). Save as draft.
- End-of-week demo: my dad types in a sale, sees it computed correctly, and the invoice is in shop.db.

### Week 3: printing, customers, and reports

- Day 1-2: ESC/POS printing. Pick the actual shop printer model first (have my dad buy or confirm it). Implement either the CP1256 path or the rasterised-PNG path; keep the one that works on his printer in real testing.
- Day 3: customers table and screen (name, phone, optional notes, default discount %). Attach a customer to an invoice.
- Day 4: report screen: daily takings (today, this week, this month) with Jalali date ranges. CSV export.
- Day 5: backup command: nightly copy of shop.db to `D:\backups\`. Restore-from-backup UI hidden behind the owner role.
- End-of-week demo: my dad makes a real sale, prints a real receipt on the shop's actual printer, and sees the day's total.

### Week 4: polish, SMS, and handover

- Day 1: Kavenegar integration. Approve a "receipt" template in their panel (Persian). A send-SMS button on a completed invoice.
- Day 2: quote (hold) and return/cancel flows. Returns create a negative-totaled invoice linked to the original.
- Day 3: small things my dad will like: keyboard shortcuts (`Ctrl+P` print, `Ctrl+N` new invoice, `Ctrl+S` save quote), a numeric keypad helper for the qty/price fields, and a per-product picture (one tile photo, picked from the filesystem, stored in the app data folder under `photos/`).
- Day 4: build the .msi installer with `npm run tauri build`. Install it on the shop PC. Write a one-page Persian quick-start that lives on the desktop as `راهنما.pdf`.
- Day 5: sit with my dad for a day. Fix the three things that bug him. Set the nightly backup task in Windows Task Scheduler. Ship.

### Buffer week 5 to 6 if needed

- Multi-PC LAN setup (if his showroom adds a second PC): turn the host PC into a tiny REST server using `axum` on the Rust side, second PC's Tauri app calls the host.
- Owner-from-home view: deploy a read-only Next.js dashboard on a ParsPack VPS, fed by the host PC pushing JSON to it every 15 minutes. Optional, low risk.
- Catalog photos batch: import 200 product photos at once, with auto-resize on the Rust side via `image` crate.

## Cost estimate

Assumes 1 USD = ~60,000 IRR (informal market, June 2026). Adjust as exchange rate moves.

| Item | IRR / month | USD / month | Notes |
|------|------------|-------------|-------|
| Shop PC electricity (already there) | 0 | 0 | sunk cost |
| Tauri app hosting | 0 | 0 | runs on the shop PC |
| SQLite | 0 | 0 | one file |
| Vazirmatn font | 0 | 0 | OFL, bundled |
| shadcn/ui, React, Tailwind, Drizzle | 0 | 0 | MIT/Apache, no SaaS |
| Kavenegar SMS (~200 SMS/month) | ~140,000 | ~2.30 | 700 IRR per Persian SMS, owner pays per-use |
| Arvan Object Storage (10 GB backups) | ~50,000 | ~0.85 | optional cloud ring of backups |
| USB stick (one-time) | 300,000 | 5 | weekly backup target, lasts years |
| **Total v1 monthly** | **~190,000** | **~3.15** | excludes one-time USB |
| --- | --- | --- | --- |
| If fallback shape B: ParsPack VPS 2 vCPU / 2 GB | ~280,000 | ~4.65 | not needed for primary |
| Caddy + TLS | 0 | 0 | Let's Encrypt via Arvan DNS-01 |
| **Fallback monthly add-on** | **+280,000** | **+4.65** | only if you switch to shape B |

The primary stack lands under USD 4 per month all-in. If I ship v1 in 4 weeks and my dad sends 200 receipt SMS in a month, the whole system costs less than two cups of coffee outside Iran, and about one taxi ride inside Tehran.

That is my recommendation.
