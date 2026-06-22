# Master Plan: CRM and Invoicing for Dad's Tile Shop

My decision-grade synthesis. I built it from four research notes (01 to 04), then checked it against six rounds of my own adversarial review. I read this first. I drill into the numbered notes, [SCHEMA.sql](SCHEMA.sql), and [DISCUSSION.md](DISCUSSION.md) for detail.

Written 2026-06-18.

## The one fact that reshapes the whole project

**Moadian (سامانه مودیان) real-time e-invoicing is legally mandatory, and I most likely cannot build the tax connector myself.** Direct transmission to the Tax Org requires routing through a certified "trusted" provider (معتمد مالیاتی), and one developer building for one shop cannot realistically become one. The hard 10 percent of this project (the tax connector) is closed to a self-build. The easy 90 percent (sqm math, lots, VAT, Jalali, thermal print) is already solved by Holoo, Mahak, Sepidar, and Hesabfa.

This flips my first instinct. Building the whole thing from zero is the wrong call, not because of skill, but because of the law. The right shape is: **buy the legally-compliant backbone, build only the tile-intelligence brain on top.**

## 1. The Decision: Buy the legal backbone, build the tile brain on top

**Path I recommend to myself: buy a compliant Iranian accounting backbone that ships a vendor-maintained Moadian connector. Do not build the Moadian connector myself.** This was the same answer across my build-vs-buy analysis and all three of its adversarial reviews.

Two concrete options for the backbone:

- **Buy Holoo APEX Tile (or Mahak Tile edition).** About 25 to 35M Toman one-time + 3 to 8M Toman/year support that gates the Moadian updates. The vendor and its 500+ dealer network keep the legally-mandatory part working forever. Holoo is the system of record for sales entry, so the fiscal invoice is always vendor-issued and vendor-transmitted, and any custom layer I add can never create legal risk. **This is the safe default.**
- **Use Hesabfa as the engine.** Cloud books + free Moadian connector + the only Iranian tool with a real two-way REST API, which matches my TypeScript skill. **This is the better integration target if I want the custom tile-brain to write back.**

**The honest catch my reviews forced out:** Holoo's data access (ODBC) is read-only and one-way. The dye-lot mismatch warning, the single most useful tile feature, cannot fire live at the cashier screen on a read-only Holoo feed. It drops down to an after-the-fact report. If I want the live mid-sale warning (and I do), the integration target should be **Hesabfa** (two-way REST), adopted as a deferred upgrade after I build and test its compliance sequencing.

**The prerequisite that gates everything: Moadian enrollment.** "Compliant soon" is only true if the shop is already enrolled (has its tax memory ID شناسه یکتای حافظه مالیاتی, a registered key in the taxpayer portal, and its economic code). If it is not enrolled, then enrollment is the critical path, not the software. **I confirm this with dad's accountant before I believe any timeline.**

## 2. The Architecture: keep selling data local, treat the cloud as thin read-only satellites

### Reconciling with my "web app self-hosted in Iran" choice

My instinct (web app, hosted in Iran, owner sees reports from home) is reasonable but it optimizes the wrong thing. The point that decides it: **the three things I care about do not need the system of record to live in the cloud.**

- **If I buy Holoo (my recommended default), this tension goes away.** Holoo is a desktop Windows program that already runs locally, prints, and transmits Moadian. There is no browser-to-Tehran selling path to break.
- **If I build the custom layer as the thing staff actually use, my research leans desktop-first (local app + local database), NOT a browser pointed at a server in Tehran.** Three of my four notes lean against pure web. My DECISIONS.md currently locks web and forbids desktop. This is a real conflict worth a five-minute reconsideration before any code (see the open question below).

### How it behaves on the things that matter

- **Internet outage, can the shop still sell?** With data local (Holoo desktop, or a desktop-first custom app): yes, fully. Ringing up, sqm/box math, VAT, lot picking, printing all work offline. With pure browser-to-VPS: no, a cashier who cannot reach Tehran cannot sell, which is worse than the paper it replaces. Iranian connectivity is throttled at times, so this is not a rare edge case. This is my strongest argument against pure web.
- **Moadian transmission (queued and retried), with one hard rule.** Every confirmed sale writes a row to `invoice_tax_submission` (queued/sent/accepted/rejected/failed + tax reference code). A background worker drains the queue with retry/backoff when the link is up; during an outage invoices pile up and transmit in order on reconnect. A dashboard badge shows the pending count. **The load-bearing rule: the fiscal receipt I hand the customer must be the transmitted one carrying its returned tax serial. I do not print a fiscal receipt until the backbone confirms acceptance.** Only non-fiscal proformas/quotes print offline. I add a rejected-invoice worklist and a void-and-reissue flow to v1, not later. I confirm the submission window (in days) with the chosen engine, because that single answer decides whether offline selling is legal at all.
- **Backup (the safe version).** I do NOT just copy the live database file (in WAL mode that misses recent commits and can be corrupt-on-restore). Instead: produce a checkpointed single-file snapshot (SQLite `VACUUM INTO` or the online-backup API; for Postgres `pg_dump`), run an integrity check, then copy that snapshot to a USB stick AND to Arvan/ParsPack object storage inside Iran. Snapshot hourly, not nightly (nightly means up to 24h of lost sales). I write a scripted restore drill and a Persian, dad-executable recovery runbook, and prove it on a fresh PC. On any restore, I reconcile Moadian state by tax reference code before resuming transmission, or a restore silently re-transmits or loses legal invoices.
- **Owner-from-home.** This is the one piece that genuinely wants the cloud, so I give it the minimum cloud: a tiny read-only dashboard on a ParsPack Tehran VPS, fed by the shop PC pushing a small JSON snapshot (daily takings, top SKUs, low stock, pending-Moadian count) every 15 minutes. Read-only means if it lags or breaks, sales are untouched. I show a clear "last updated" staleness indicator. This flips the original model: the cloud serves reports, not transactions.
- **Multi-PC in the showroom.** One PC today, two to three later. I solve it on the LAN (promote the counter PC to host, point the second client at it). No cloud sync engine. The new risk: the host PC becomes a single point of failure. I accept or mitigate that on purpose.

## 3. What changed because of my adversarial review

- **"Compliant soon" was resting on an unverified prerequisite.** Moadian enrollment is now a hard Phase-0 gate.
- **Print-then-sync can issue an illegal fiscal document.** Rule added: fiscal print waits for the tax serial; only proformas print offline.
- **Buy-Holoo cannot deliver the feature that justifies building.** Read-only ODBC kills the live dye-lot warning; that feature moves to a Hesabfa (two-way REST) upgrade.
- **My labor estimates were too optimistic.** I re-baselined the custom layer as a 3 to 4 month real-world part-time effort, not 4 to 8 weeks. The bought backbone is the correct first commitment; the build is the earned upside, not a same-quarter promise.
- **I underweighted business continuity.** Parallel-run the bought backbone alongside paper for at least one month (paper stays the legal fallback until Moadian acceptance receipts are verified per invoice). Ship the custom layer only after 60 days, read-only first. I write the lock-in exit plan now (scheduled dump of the backbone tables to Arvan/ParsPack from day one).
- **The backup story was not safe or tested.** WAL-safe snapshot + integrity check + scripted restore drill + Moadian reconciliation on restore (section 2).
- **My "copy-from-template" stack was about 30 percent unproven.** The ESC/POS crate name, an Arabic codepage constant, a date-picker subpath, and a migration/encryption claim were wrong or version-fragile. I treat the stack as needing a week-1 de-risking spike (compile the printing path on the ACTUAL confirmed printer, default to rasterise-to-PNG with bidi shaping, not a codepage) before I trust any schedule. I confirm the exact printer model in week 0.

## 4. The stack I recommend

**First commitment (buy):** Holoo APEX Tile edition (or Mahak Tile), dealer-installed, with the annual support contract that keeps Moadian current. No stack to build. This is the system of record.

**If/when I build the custom tile layer (deferred, Hesabfa-REST upgrade path):**

- **Shell:** my research's primary technical pick is Tauri 2 desktop (local SQLite, offline-capable, drives the USB printer natively). This conflicts with my locked "web" decision, so I resolve it on purpose. If the web lock stands, the fallback is Next.js 15 (App Router, Node runtime) on a ParsPack Tehran VPS, and then I must solve the browser-cannot-drive-a-USB-thermal-printer problem with a network printer at a static LAN IP or a small local print-helper binary.
- **UI:** React 19 + Vite 6 + TypeScript strict, shadcn/ui with `rtl: true` + Tailwind v4 + Radix DirectionProvider. State: Zustand v5 (add TanStack Query v5 for the offline outbox).
- **DB / ORM:** SQLite (WAL) via Drizzle ORM for desktop; Postgres 17 + the same Drizzle schema for web. Caveat: Drizzle's migrator does not run inside a WebView and `tauri-plugin-sql` has no at-rest encryption for a DB holding customer phone numbers, so both need a decision in the week-1 spike.
- **Money:** store integer Rial, display Toman via `Intl.NumberFormat('fa-IR')`. **Dates:** store UTC ISO, render Jalali only (date-fns-jalali). **Digits:** `@persian-tools/persian-tools` for Fa/Ar to En input.
- **Fonts:** Vazirmatn Variable, self-hosted woff2 (no CDN, sanctions-stable).
- **Printing:** the rasterise-to-PNG path (render the receipt body to a 1-bit image with bidi shaping, send via `GS v 0`) is the printer-agnostic default, NOT a codepage. I verify the escpos API against the real printer in week 1.
- **SMS (Phase 3):** Kavenegar REST templates, Melipayamak as the hot swap. **Auth:** local users table, argon2/bcrypt + sessions, two roles. No Auth0/Auth.js.

**Data model:** [SCHEMA.sql](SCHEMA.sql) is the ready reference even on the buy path. It tells me what fields to read out of Holoo/Hesabfa and what the custom layer must model. Key design wins: brand -> product -> sku with `UNIQUE(brand_id, name)` prevents the multi-brand name-collapse bug; lot is first-class so the dye-lot warning is queryable; returns and cancellations are different mechanisms on purpose; money is BIGINT Rial; append-only ledgers for stock/price/payments/tax.

## 5. Phased delivery plan

### Phase 0 (this week): close decisions + environment
Close the Moadian path (enrolled? which engine?), the print-shape sub-decision, card-POS reality (the Shaparak terminal prints its own receipt, I only record the ref), printer model, SKU count (50 = hand-type, 5000 = Excel import is MVP scope), single shop y/n, user count. Provision a ParsPack/Arvan VPS, scaffold the repo, get a Hesabfa sandbox key, create a Kavenegar account. **Do the 30-minute dad interview with a photo of a current paper receipt.**

### Phase 1 MVP (target 4 to 6 weeks full-time, realistically 3 to 4 months part-time): smallest Moadian-legal paper replacement
In scope: multi-brand catalog (brand own/third-party flag, SKU keyed `UNIQUE(brand_id, name)`); customer master (phone, name, address, history); invoice editor with 3 states (sale / quote-hold / cancelled-return); line = product + brand + sqm + unit price + discount (amount AND percent) + total; lot/batch on each line with a basic mismatch warning; box rounding + cutting-waste; Rial-stored Toman-displayed money with a 10 percent VAT line; Jalali dates; Persian RTL; Moadian transmission via the chosen engine; receipt to the confirmed printer; one owner login; daily takings report; hourly backup + offline write queue.

Ruthlessly OUT: multi-user roles, installer commission, supplier cost/margin, aged receivables, multi-payment split/installments, price-list versioning UI, SMS, multi-location, sample loans, project takeoff, ancillary auto-attach, caliber/PEI/slip/shade surfacing (add columns now, surface later), lot reservation, return re-inspection workflow.

Week-by-week (full-time baseline; double for part-time):
- **Week 1:** Scaffold proven (RTL renders Persian, Toman formatter, Jalali picker). Brand/product/lot migrations. Catalog list + edit. Deliverable: dad sees his catalog on screen in Persian.
- **Week 2:** Invoice schema + editor, 3 states, sqm input, box rounding, waste preview, discount, VAT, payable. Deliverable: dad types a sale, totals compute, the row persists.
- **Week 3 (riskiest, front-loaded):** Moadian integration against the sandbox. Invoice submits, gets a fiscal reference, status stored. Deliverable: a test invoice transmits and is accepted in the sandbox.
- **Week 4:** Printing on the ACTUAL shop printer (raster path). Customer master + attach to invoice. Deliverable: a real sale prints a real Moadian-referenced receipt.
- **Week 5:** Lot capture + a basic mismatch warning. Daily takings. Hourly backup + restore drill. Offline write-queue. Deliverable: an end-to-end day on real data.
- **Week 6 (buffer):** Shadow dad for a day, fix the top 3 frictions, Excel import if needed, deploy, ship a one-page Persian quick-start. Deliverable: live, paper retired.

### Phase 2: inventory depth + economics
Full stock ledger, lot reservation against open quotes, the dye-lot mismatch warning end-to-end (the most useful tile feature), multi-payment per invoice (cash/card/transfer split + deposit/installment), installer commission ("introduced by" + monthly payout report), supplier cost capture -> brand/SKU margin, mixed units for glue/grout/spacers/clips.

### Phase 3: people, money-over-time, inflation
Multi-user roles (cashier vs owner), aged receivables (0-30/31-60/61-90/90+) + monthly statements, price-list versioning (critical under inflation), Kavenegar SMS receipts, owner dashboard (daily/weekly/monthly revenue, top SKUs/customers, brand sales, dead stock).

### Phase 4: scale
Multi-location stock + transfers, accounting export to dad's accountant's software, advanced reporting (margin by job, sales by vendor/salesperson), project multi-room takeoff, sample-loan tracking, read-only owner-from-home view.

## 6. Top 5 risks and mitigation

1. **Moadian certification/bridge slips the whole timeline.** Use Hesabfa's existing free certified Moadian connector as the engine; never attempt direct gov-endpoint certification in MVP. Front-load to Week 3.
2. **Web stack cannot print to the shop's USB printer.** Close the print-shape decision in Phase 0; default to a network thermal printer at a static LAN IP, or a small local print-helper, or run the app on a shop-LAN mini-PC.
3. **Internet outage stops the shop selling (the web-lock's core weakness).** Optimistic writes + outbox queue from day one; ESC/POS printing works offline; queued invoices transmit on reconnect. Or reconsider desktop.
4. **Persian thermal rendering is garbled.** Render to a 1-bit raster PNG with Vazirmatn, send via `GS v 0`; test on the real model in Week 4.
5. **Second-hand requirements (no dad/clerk interview, no real receipt seen).** 30-minute dad interview in Phase 0 with a photo of a current paper receipt; Week 6 shadow day as a hard checkpoint.

## 7. Confidence and the 3 things most likely to be wrong

Overall confidence about 0.78. The direction (buy the legal backbone, build only the tile brain, keep selling data local, treat cloud as read-only satellites) survived my adversarial review with caveats, not rejections.

1. **Moadian enrollment status and exact compliance sequencing.** If the shop is not enrolled, "compliant soon" is wrong and enrollment becomes the project. The precise rule for when a fiscal serial must exist before a receipt is handed over is assumed from my notes, not verified against the live spec or the chosen vendor. This is the most likely thing to be wrong and the most consequential. I verify with the accountant and the vendor before I commit dates.
2. **The web-vs-desktop conflict is unresolved.** If I keep the buy path (Holoo desktop) it is moot. If I build on web as locked, I inherit the print-helper problem and the outage-selling weakness. I settle this on purpose.
3. **Build-time and skill estimates.** A part-time student during term has near-zero reliable hours. I double any multi-week estimate. The custom layer is a 3 to 4 month effort, not weeks. This is fine ONLY because the bought backbone keeps the shop legal and selling the whole time. The danger is treating the build as the urgent path; it is the upside, not the floor.

## 8. Recommended next action

The cheapest, safest first move that makes progress no matter what I decide later:

1. **Confirm Moadian enrollment** with dad's accountant (the tax memory ID, registered key, economic code). This gates everything.
2. **Do the 30-minute dad interview** with a photo of a current paper receipt. This surfaces 20 requirements nobody can see from outside.
3. **Get a Holoo Tile demo AND a Hesabfa sandbox key** in parallel, so I can see the backbone with my own eyes before deciding buy-only vs buy-plus-build.
4. Then decide: buy-only (fastest to legal + digital), or buy-plus-build the tile brain (best, slower).

## Cross-reference

| For | See |
|---|---|
| Iranian POS options, prices, build-vs-buy detail | [01-iranian-pos-landscape.md](01-iranian-pos-landscape.md) |
| Global tile CRM features to copy, dye-lot warning | [02-global-tile-crm.md](02-global-tile-crm.md) |
| Tile data musts + Iran integration constraints | [03-tile-and-iran-constraints.md](03-tile-and-iran-constraints.md) |
| Tech stack, Tauri vs Next.js, code snippets | [04-tech-stack.md](04-tech-stack.md) |
| My spec, weak spots, 18 open questions | [DISCUSSION.md](DISCUSSION.md) |
| Locked decisions | [DECISIONS.md](DECISIONS.md) |
| Database schema, ready to use | [SCHEMA.sql](SCHEMA.sql) |
