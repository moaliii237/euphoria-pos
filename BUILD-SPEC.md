# BUILD-SPEC: My Self-Built Tile-Shop App

This is my build spec. I put it together from my own research and verification work (the Moadian API path, the Moadian field spec, a competitor UX teardown, cashier UX, and two rounds where I argued against my own plan to find the holes). This is what I build.

Decision: **I build the whole app myself.** The only outsourced piece is Moadian transmission, done through a certified relay API. The app stays the system of record and the UX.

Written 2026-06-18. Pairs with [PLAN.md](PLAN.md), [SCHEMA.sql](SCHEMA.sql), [DEMOS.md](DEMOS.md).

## 1. Moadian integration (the one legally-hard part)

As a solo developer I can't self-certify direct transmission to the Tax Org, and when I checked the assumptions I found three traps that kill the naive "do it directly" plan:

- The real gate is the **GICA digital signing certificate** (گواهی مهر سازمانی). For a natural person (شخص حقیقی), the free public center may not issue it; I would go through a private مرکز میانی (cost + friction). No certificate, no direct connection.
- The **direct-by-taxpayer route may currently be disabled** (روش ارسال مستقیم توسط مودی غیرفعال). I do not assume it as a migration target.
- **No mature TypeScript Moadian client exists.** Every battle-tested client is PHP (Jooyeshgar, Snapp, BaseMax). Doing it directly means porting PHP crypto (JWS signing, AES/RSA) to TS, which is 3 to 6 weeks of unforgiving work where signatures silently break.

### The decision: relay-first, two-adapter architecture

I build one interface, `submitInvoice(invoice) -> { taxid, referenceNumber, status }`, with two implementations behind it:

- **`RelayAdapter` (ship this, treat it as permanent).** POST a flat JSON invoice to a non-معتمد relay/واسط API; the relay does the signing, encryption, and government handshake; dad stays the legal issuer of record. Providers: **Malitor** (free programmer tier + government sandbox) or **Limotx** (about 16k to 25k Toman/invoice, free tier, self-held keys). Integration is days, zero crypto.
- **`DirectAdapter` (deferred, attempt-and-confirm only).** It drops the per-invoice fee to zero, but I only pursue it after THREE gates are all green on the live system: (1) `ارسال مستقیم توسط مودی` is actually selectable + active in this shop's کارپوشه, (2) the GICA certificate/key/CSR is registered from the correct center for the shop's legal-person type, (3) a test invoice is accepted in the government sandbox (`sandboxrc.tax.gov.ir`). Until all three are green, the relay is permanent, not a bridge.
- **Second fallback (only if no relay works): Hesabfa as the Moadian engine** via its free connector. Cost: I cede the accounting backbone to Hesabfa.

### Phase-0 accountant checklist (blocking, before any tax code is written)

- Active کارپوشه + tax file
- Economic code (کد اقتصادی / `tins`)
- شناسه یکتای حافظه مالیاتی (the fiscal-memory id)
- Legal-person type: حقیقی (natural) vs حقوقی (legal), this decides the certificate center
- GICA certificate path confirmed
- شناسه کالا/خدمت (13-digit national codes) pulled for the top tile SKUs from `stuffid.tax.gov.ir`, WITH each code's registered VAT rate

## 2. Best-of feature list (why this beats Holoo / Mahak / Hesabfa)

`[NEW]` = no Iranian competitor has it (the moat). `[BEST-OF]` = exists somewhere, but no single tool combines them well.

### Screen 1: Product / Item card
- `[BEST-OF]` Photo-first RTL card (tile is visual; competitors lead with a Windows-Forms grid).
- `[BEST-OF]` Auto unit-math: pieces/box, sqm/box, kg/box, derives sqm <-> box <-> piece inline (Holoo charges extra for two-unit).
- `[NEW]` **Batch as a child table, not a field.** Each row = batch number, production date, landed cost/sqm, qty-on-hand per warehouse. Every Iranian tool mixes up "grade/class" (quality) with dye-lot (shade batch). This is the single biggest data-model win.
- `[BEST-OF]` Multi-price grid (retail / dealer / project / cash / cheque) with one-click bulk % raise (critical under inflation).
- `[BEST-OF]` Always-on "where used": last cost, last sale price, on-hand by batch.

### Screen 2: Invoice / Factor editor (the heart)
- `[BEST-OF]` Keyboard-first hot loop: F-keys + type-ahead inline search, no modal item picker (copy Mahak's muscle memory).
- `[BEST-OF]` Length x width x count -> auto sqm per line (Siba's killer detail).
- `[NEW]` **Live margin chip**: real-time, Toman-native, recolors green/amber/red as you discount, owner-only.
- `[NEW]` **Dye-lot guard banner**: on a customer with history, fetch the original batch, check stock, red banner + manager approval if it is absent or different. The headline moat.
- `[BEST-OF]` Built-in service lines: cutting (برش), beveling (ابزارزنی), freight (کرایه حمل) with auto installer/worker share.
- `[NEW]` **Project/site grouping**: a construction site's mixed-brand staged-payment orders roll into one ledger.
- `[BEST-OF]` Inline Moadian status pill showing the returned شماره منحصر به فرد مالیاتی.

### Screen 3: Customer / طرف حساب
- `[BEST-OF]` Customer type (retail/installer/contractor/project) that auto-selects the price level.
- `[NEW]` **Tile-aware purchase history**: each row shows SKU + batch + sqm + date (the data that powers the dye-lot banner).
- `[BEST-OF]` Balance + aged AR buckets, installer link with per-sqm payable accrual, one-tap SMS/PDF statement (Kavenegar).

### Screen 4: Inventory + lot/batch
- `[NEW]` **Stock keyed by SKU + batch + warehouse**, in sqm AND boxes, with landed cost per batch.
- `[NEW]` **Available vs on-hand** (reservations against open quotes; competitors let two clerks sell the same batch).
- `[BEST-OF]` Kardex per batch, inter-warehouse transfer, batch capture on PO receipt.
- `[NEW]` **Dead-stock by value** report (months-on-hand).

### Screen 5: Reports / Dashboard
- `[NEW]` **Brand-profit board**: margin by brand/factory after returns + breakage ("which brand to push").
- `[NEW]` **Margin by project/site** and **margin by SKU/batch** (lot-based costing makes it exact).
- `[NEW]` **Installer-payout** report + **dye-lot exception log**.
- `[BEST-OF]` Modern web dashboard with drill-through + one-tap PDF/SMS (beat Hesabfa on tile-specificity).

**The five "copy one thing" anchors:** Mahak's keyboard invoice, Siba's L x W + worker-share, QFloors' on-screen live margin, Hesabfa's cloud-dashboard mindset, and the three `[NEW]` moats nobody has (dye-lot warning, batch-first inventory, brand-profit board).

## 3. MVP cut (smallest set that replaces paper AND is Moadian-legal)

### IN
1. **Product card** with unit-math (sqm/box) + **batch child table** + **`shenase_kala` (13-digit code) field** (block invoicing a line with no code).
2. **Cashier invoice editor**: type-ahead search, sqm auto-rounds to boxes, per-line + invoice discount, VAT 10%, Toman display / Rial storage, Jalali dates, Persian-digit input.
3. **Lot picker + dye-lot warning** (cheap once batch is first-class, do not defer the moat).
4. **Payment capture** (`F9`): cash, card-with-trace-number, transfer, deposit, نسیه. Records the Shaparak terminal ref (no gateway).
5. **ESC/POS thermal print** (raster Persian via Vazirmatn) + A5/A4 PDF.
6. **Moadian relay submission**: `RelayAdapter` POSTs the invoice, stores `{taxid, referenceNumber, status}`, prints with a "در انتظار کد مالیاتی" placeholder, back-fills async. Supports type 1 (B2B) and type 2 (B2C), pattern 1 (فروش).
7. **Customer** with Moadian buyer-identity fields (economic code, national id, postal code) without which there is no type-1 invoice for the VAT-credit trade segment.
8. **Inventory**: stock by SKU+batch+warehouse, decrement on sale, receive against PO with batch capture.
9. **Submission worklist**: queue, retry, and a **rejected-invoice worklist** (errors 0333/0344/0303301), respecting the **12-day deadline** (2% penalty).
10. **Schema additions** (see section 6): Moadian fields on invoice/uom/product/customer/tax-submission.

### DEFERRED (the app still beats paper without these)
`DirectAdapter` (self-tsp crypto, until the 3 gates are green); brand-profit board, margin-by-project, installer-payout, dead-stock (data captured in MVP, reporting later); quote-to-invoice re-pricing, hold/park, full returns/credit-note (اصلاحی/ابطالی) automation; multi-warehouse transfer UI, reservation-against-quote, commission; installment scheduling, WhatsApp share, SMS statements; export pattern (صادرات) customs fields.

**MVP litmus test:** a walk-in cash sale prints a thermal receipt AND lands an accepted fiscal invoice with a real شماره منحصر به فرد مالیاتی via the relay, with the correct شناسه کالا on every line.

## 4. Architecture: Web (Next.js 15 + Postgres), local-first

**My pick: web, NOT desktop.** Reasoning:

- **Offline selling** (the only point favoring desktop): I solve it on web with a **local-first cashier loop**. Every keystroke mutates a local draft (IndexedDB); the sale commits and prints locally without waiting on the network; Moadian submission + SMS are queued for background sync. The Moadian 12-day window makes async submission the correct design anyway, so I never block the cashier on the tax call.
- **Thermal printing** works from web via a tiny localhost print agent / WebUSB. Not a reason to go desktop.
- **Owner-from-home (the decider):** one web deploy serves the counter AND the owner's phone from one database. Desktop would need a separate sync layer just for the owner read. Web wins clearly here.
- **Solo-dev velocity:** the whole stack (Next.js, shadcn/ui RTL, Vazirmatn, date-fns-jalali, Drizzle, Postgres) is web-first, one language, one codebase.

**Hedge:** I build the cashier UI as a standard SPA and keep DB access behind a repository layer, so Postgres <-> SQLite is swappable and the app could later be wrapped in Tauri with minimal change if the showroom internet turns out to be catastrophic.

### Stack
- Next.js 15 (App Router) + React 19 + TypeScript strict
- Postgres 17 + Drizzle ORM (repository layer for swappability)
- shadcn/ui (`rtl: true`) + Tailwind v4 + Radix DirectionProvider
- Vazirmatn Variable (self-hosted woff2), `@persian-tools/persian-tools` for digits
- date-fns-jalali (store UTC, render Jalali), `Intl.NumberFormat('fa-IR')` (store Rial, show Toman)
- Local-first: IndexedDB draft + background sync queue with a per-invoice idempotency key
- ESC/POS raster printing via a local print agent; Kavenegar REST for SMS
- Auth: local users table, argon2 + sessions, roles (owner, clerk, warehouse)

## 5. Top 5 build risks + week-1 de-risk

| # | Risk | Why it kills the project | De-risk in week 1 |
|---|---|---|---|
| 1 | Moadian path assumption wrong (direct disabled, certificate ungettable, relay terms change) | The one legally-hard part | Run the Phase-0 accountant checklist; sign up for Malitor/Limotx free tier and POST one test invoice to the gov sandbox; confirm a real taxid comes back. Prove the relay before building UI. |
| 2 | شناسه کالا/خدمت mapping (0333/0344 hard-rejects) | Every line needs a valid 13-digit code with a matching VAT rate, or the whole invoice bounces | Pull ceramic-tile codes from stuffid.tax.gov.ir, build the SKU -> shenase_kala mapping + per-code VAT validation for the top 20 SKUs. First-class MVP task. |
| 3 | Offline / local-first correctness (lost sales, double-submit) | A cashier loop that blocks or loses data on a cut is unusable | Build the local-first commit path first (commit locally -> print -> enqueue) with a per-invoice idempotency key so retries never double-submit. Test by killing the network mid-sale. |
| 4 | Batch / dye-lot data model (the moat) | If batch is not first-class from day 1, retrofitting means rewriting inventory + invoicing | Lock the SKU + batch + warehouse schema and the lot-picker default logic in week 1, before any invoice code depends on flat stock. |
| 5 | RTL / Persian-digit / Jalali / Rial-Toman correctness | Bidi digit reorder, wrong rounding, or Toman/Rial confusion = wrong money on a legal document | Stand up the money + locale primitives first: Rial-integer storage / Toman display, `digitsFaToEn`, date-fns-jalali, LTR-isolated right-aligned numeric cells. Unit-test the sqm ceil-to-boxes and VAT math. |

## 6. The single recommended first coding step

**Build the `submitInvoice()` interface with a working `RelayAdapter`, and prove it end-to-end against a relay provider's government sandbox, before writing any UI.**

Week 1:
1. Define `submitInvoice(invoice) -> { taxid, referenceNumber, status }` with `RelayAdapter` and a stub `DirectAdapter`.
2. Sign up for Malitor (free programmer tier + sandbox) or Limotx; register the shop's key once.
3. Build one minimal valid pattern-1 invoice payload (one tile line, `mu`=1645 متر مربع, a real `sstid` from stuffid.tax.gov.ir, VAT 10%) and POST it to the sandbox via the relay.
4. Confirm I get back a real `referenceNumber` + 22-char `taxid`; store it in `invoice_tax_submission`.

This retires the project's #1 risk in the first days and gives every later screen a proven tax pipe to plug into. Everything after (cashier UX, dye-lot moat, dashboards) is conventional app-building with far less existential risk.

## 7. Moadian schema additions (applied to SCHEMA.sql)

My field-spec checklist, added to the schema:
- `uom.moadian_code` (seed: 1645 متر مربع sqm, plus box/piece/kg codes)
- `product.shenase_kala` (13-digit national code) + `product.moadian_vat_rate` (the code's registered rate)
- `customer.economic_code`, `customer.national_id`, `customer.postal_code`, `customer.buyer_type_code` (Moadian buyer identity for type-1 invoices)
- `invoice.moadian_inty` (invoice type 1/2), `invoice.moadian_inp` (pattern), `invoice.moadian_ins` (subject), `invoice.moadian_setm` (settlement type)
- `invoice_tax_submission.taxid CHAR(22)` (the unique tax id) with a length CHECK, plus the existing status/reference columns

## Cross-reference

| For | See |
|---|---|
| Build-vs-buy synthesis, deployment, backup | [PLAN.md](PLAN.md) |
| Database schema (with Moadian fields) | [SCHEMA.sql](SCHEMA.sql) |
| Verified demo links + 7-point test plan | [DEMOS.md](DEMOS.md) |
| Tile data + Iran integration constraints | [03-tile-and-iran-constraints.md](03-tile-and-iran-constraints.md) |
| Competitor feature reference | [02-global-tile-crm.md](02-global-tile-crm.md), [01-iranian-pos-landscape.md](01-iranian-pos-landscape.md) |
