# Payamgostar (پیام گستر) vs Euphoria - Competitive Analysis and Roadmap to Beat Them

I researched payamgostar.com, their pricing, their mobile app, and some third-party reviews,
then compared all of it against what Euphoria actually does in the code. This is what I
found and how I plan to win.
Date: 1405/03 (2026-06).

---

## Summary - why I think I win

Euphoria is the only CRM built FOR an Iranian tile and ceramics shop, instead of a generic
enterprise CRM bent into one. Payamgostar is a heavy, per-seat, cloud-or-server CRM where
the tile math (sqm/box, dye-lots, calibers, driver حواله) only exists if you pay to build it
with their form builder in a higher tier, where Moadian tax and cheques live in a separate
accounting package, and where the mobile app and the integrations are locked to the top
plan. Euphoria ships all of that as first-class screens, offline on the shop's own PC, as a
one-time purchase like Holoo.

My strategy: win on specialization and ownership, reach parity on the few "CRM maturity"
signals that lose deals (a real per-customer view, a quote flow, price tiers, date-filtered
reports), and on purpose skip the enterprise traps (BPMS engine, VOIP call center, Power BI,
web loyalty portal, configurable workflow designer, live two-way ERP sync, native app-store
app). Those traps fight the offline/simple/one-time identity that is my real edge.

---

## Where Euphoria already beats Payamgostar

1. Offline, own your data, single PC. Euphoria runs embedded Postgres on the shop's own
   machine: no server, no internet, nothing central to hack or subscribe to. Payamgostar's
   cloud puts the customer book on a vendor server, and even its on-prem version needs a
   server plus a static IP plus IT to set up.
2. One-time license like Holoo, vs Payamgostar's per-user/month stacking (about 420k to 840k
   Toman per user per month, plus 10% VAT, with a 30-user minimum on the top tier). For a 1
   to 5 person shop, the cost story alone wins.
3. Tile-native selling that no generic CRM has: sell by sqm, ship whole boxes (server-side
   box rounding plus waste %), dye-lot and caliber tracking with a shade-mismatch warning,
   formats, a multi-brand catalog, and a driver delivery voucher (حواله) per sale.
4. Native Moadian (سامانه مودیان) e-invoicing built into the invoice. Payamgostar has no
   native Moadian sender; it offloads tax to a separate accounting package.
5. Native cheque (چک) tracking on the Persian calendar (money in and out, due dates), for
   both the customer and the supplier side. Payamgostar has no native cheque feature.
6. Server-authoritative correctness: price, cost, VAT, and box are re-read and recomputed on
   the server, the whole sale runs in one transaction, stock can never go negative, and the
   fiscal call happens after commit.
7. Native profit reporting (buy vs sell) at line/brand/month level with zero setup, plus a
   live per-employee sales-target board. Payamgostar's real margin lives in its external
   accounting package or Power BI.
8. Persian-first as a product: full RTL, Jalali everywhere, Toman/Rial, nice fonts, a
   one-click no-admin installer, and built-in backup/restore. Payamgostar is widely described
   as cluttered and dated.
9. Right-sized RBAC plus modern crypto (scrypt + HMAC sessions with a live DB re-check),
   without the call-center/BPMS/org-hierarchy bloat a shop will never use.

## The three credibility gaps that make us look "less of a real CRM" (fix these first)

- No per-customer 360 view. We call ourselves a CRM but had no customer detail page. Every
  record already carries `customer_id`, so this is just a read-only assembly screen. FIXED in
  this round.
- Quote / pre-invoice (پیش‌فاکتور) is not wired into selling. The label exists but there is
  no save path. A showroom's number one daily need is "give the customer a price to take
  home."
- Price tiers are not wired. `price_history.price_tier` and `customer.default_price_tier`
  exist, but the invoice hard-codes retail. Contractors and walk-ins should be priced
  differently.

---

## Payamgostar feature map (what they actually have)

In the "Euphoria today" column, "yes" means we have it, "no" means we do not.

| Module (Persian) | What it does | Euphoria today |
|---|---|---|
| CRM پایه | contacts, history, kartabl, internal chat, leads, opportunities | core yes (no 360 page before, now added) |
| مدیریت خرید و فروش | quote to invoice, price lists, commission, sales reports | invoice yes; quote/tiers/commission no |
| انبار / موجودی | warehouse receipts, Kardex, reorder point, transfers | stock via invoice + CSV only; no Kardex/receipts |
| حسابداری (جدا) | external package; cheques and tax live here | native in Euphoria (this is our moat) |
| هوش تجاری / BI | dashboards, report builder, leans on Power BI | native profit/brand/month reports yes |
| تبلیغات / پیامک | bulk segmented SMS, campaigns | one-at-a-time SMS only |
| باشگاه وفاداری | volume tiering, loyalty club (web portal) | ranking exists; no tiers/club |
| فرم‌ساز و BPMS | configurable forms + workflow engine | out of scope (enterprise trap) |
| مرکز تماس | VOIP, call recording, CTI screen-pop | out of scope (click-to-call instead) |
| خدمات پس از فروش | structured support tickets | no (high value to add, tile-aware) |
| اتوماسیون اداری / کارتابل | task assignment + notification | calendar exists; no assignment yet |
| موبایل | Android app, top-tier only, rated 3.1/5 | none (a LAN phone view is the plan instead) |
| یکپارچه‌سازی | two-way ERP/Holoo/Sepidar connectors | one-way export is the plan |
| تجارت الکترونیک | webstore sync | out of scope |

Pricing: per-user/month, tiered (Basic / Professional / Unlimited). The mobile app, the
advanced report builder, and the integrations are gated to the most expensive plan. They
offer a 30-day trial.

---

## ROADMAP - in priority order to beat them

### Quick wins (high impact, about 3 days or less each)
1. Reports date-range filter (this month / last / quarter / year / custom Jalali). This is
   the single most-missed everyday capability. (this round)
2. CSV/Excel export + print on every report table. (this round)
3. Quote (پیش‌فاکتور) save path: save without a stock decrement, payment, or Moadian call,
   and make it printable.
4. Click-to-call plus a global "find customer by phone". This approximates the CTI screen-pop
   with zero telephony.
5. Reorder point per product, driving a low-stock report plus a home widget. (this round)
6. A/B/C customer grade from the existing ranking, shown on the list and at the POS. (this round)
7. Settings-driven invoice numbering (custom start, yearly reset, a distinct PRE- series).

### Features to build (priority 1 then 2 then 3)
- P1 Customer 360 detail page: invoices, balance moves, payments, reminders, SMS, birthday. (this round)
- P1 Wire price tiers into selling (retail/wholesale/contractor).
- P1 Convert pre-invoice to sale (runs saveInvoice on an accepted quote).
- P1 Stock-movement documents (goods-receipt by lot/caliber, adjustment/write-off, transfer).
  This is the biggest functional hole, and it is the foundation for Kardex and reorder.
- P2 Per-product Kardex (every in/out plus a running balance) plus a stock-on-hand report.
- P2 Receivables/payables aging (30/60/90) plus a collections worklist on the home screen.
- P2 Cheque register (دفتر چک): received vs issued, a status workflow, bank/serial, portfolio.
- P2 First-class sales/purchase returns (فاکتور برگشت) with stock and receivable reversal by lot.
- P2 Bulk segmented SMS (audience filters, cost preview, throttled send, logged).
- P2 Installer/referral commission plus a payout report (the fields already exist).
- P2 After-sales tickets linked to the invoice and the dye-lot.
- P2 Assign tasks/reminders to an employee, plus a per-user home board and a "new for you" badge.
- P2 Guided first-run onboarding, a "load demo shop" option, and short Persian how-to videos.
- P2 In-app Help / report-a-problem (it bundles logs plus a backup) and a published support line.
- P3 per-customer price override, per-salesperson history and by-format/caliber reports,
  loyalty tiers plus a printable account statement (صورت‌حساب), discount/return approval plus
  edit-lock, a "due today" SMS queue with holiday templates, and a tamper-resistant audit log
  plus a PIN re-prompt.

### Strategic bets (bigger differentiators, but stay offline)
- One-way Holoo/Sepidar-compatible export. This takes away about 70% of Payamgostar's
  strongest local moat (ERP connectors) without a live connector, an SA password, or a
  server.
- Responsive read-only LAN phone view from the same PC. This answers their mobile app with no
  app store and no cloud: the owner checks the shop from a phone on the shop Wi-Fi.
- Lightweight fixed-stage deal pipeline (enquiry then quoted then sample then won/lost). This
  closes the قیف فروش gap without a configurable BPMS.
- Barcode workflow (print Code128 SKU/lot labels, scan to add a line, scan to receive). This
  gets us ahead of them (they document none), and `sku.barcode` already exists.
- Showroom POS-lite quick-sale mode. This is the one retail scenario Payamgostar genuinely
  can't do.

### On purpose NOT building (the enterprise traps)
BPMS/workflow engine, VOIP call center, Power BI, web loyalty/payment portal, live two-way
ERP sync, native app-store mobile app, configurable form/workflow builder. Each of these
fights the offline, simple, one-time-purchase identity that is Euphoria's real edge.
