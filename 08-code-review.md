# Euphoria CRM - Code Review (My Action List)

> ## RESOLUTION LOG (applied 1405/03/29 = 2026-06-19)
> I fixed all 5 BLOCKERS and the security/integrity HIGH items, type-checked them, ran the
> unit tests (14/14 pass), did a production build (22 routes green), and smoke-tested the
> transaction guarantees against the real PGlite driver (`scripts/smoke-tx.mts`).
>
> - **B1 secret**: `lib/auth-core.ts` no longer has a shared default. It uses `AUTH_SECRET`
>   or generates a unique per-install secret in `.auth-secret` (gitignored). I added it to `.env.example`.
> - **B2 transaction**: the whole sale now commits inside one `db.transaction`, and the Moadian
>   call runs AFTER commit. I checked that rollback reverts all writes.
> - **B3 invoice number**: derived from the inserted row id. `clientRef` is now a `randomUUID()`.
> - **B4 Moadian money fields**: full per-line breakdown (`prdis/dis/adis/vra/vam/tsstam`) plus
>   the invoice sums (`tprdis/tdis/tadis/tvam/tbill`). `validate.ts` reconciles them.
> - **B5 authorization**: every write action now calls `requireArea(...)`: suppliers, products,
>   import, customers, birthdays, invoices, calendar. Plus page guards on products*/invoices/new.
> - **H1 session**: sessions carry an expiry and are re-checked against the DB on every request
>   (a deactivated, role-changed, or deleted user loses access immediately).
> - **H2 stock**: guarded decrement that can never go negative. It also decrements non-lot items now.
> - **H4 credit**: نسیه sales book `paid=0` and raise the customer's balance (receivable). Only
>   real tender writes a payment row.
> - **H6/M1 integrity**: tile quantities re-rounded to whole boxes on the server, discount clamped 0 to 100.
> - **M2/M3 roles**: only a developer may create a developer, and admins can't lock themselves out.
> - **M10 perf**: I collapsed the per-line product lookups into one `inArray` query.
>
> Returns/quote invoice states (part of my original 3-state plan) are still a feature to build,
> separate from these fixes. The remaining LOW/cosmetic items below are non-blocking.

---

I went through the code in four passes (Auth/Security, Money/Invoice, DB/Queries, and
Comments/Quality), then merged everything into this one list. Scope: Next.js 15 + React 19 +
TS, Drizzle over PGlite, server actions, signed-cookie auth. Context: I sell this to several
shops, packaged as a desktop app. I fixed it top-down.

All paths are relative to `app/`. I deduplicated the findings, and where I caught the same
issue in more than one pass I note it as (xN).

---

## 1. BLOCKERS (must fix before selling)

### B1. Hardcoded fallback signing secret ships to every install, so anyone can forge a session
`lib/auth-core.ts:6` had `const SECRET = process.env.AUTH_SECRET || "euphoria-local-secret-change-me";`
`AUTH_SECRET` was not even in `.env.example` (only `DATABASE_URL`, Moadian, SMS), so every shop ran the public default. With the same secret in every desktop bundle, anyone could mint `signSession({uid:1,name:"x",role:"developer"})` and become admin on every copy I shipped.
Fix: throw at startup if `process.env.AUTH_SECRET` is unset or short, generate a unique per-install secret at provisioning, store it outside the bundle, and add `AUTH_SECRET` to `.env.example`.

### B2. No DB transaction around the whole sale, so a partial commit corrupts money and inventory (x3)
`app/invoices/new/actions.ts:108-164` ran about 7 sequential `db.insert`/`db.update` calls (header, lines, stock decrement, payment, delivery note, tax submission, back-fill `taxSubmissionId`) with no `db.transaction(...)`. A crash or a PGlite error in the middle leaves an invoice with no lines, or stock decremented with no payment row. Drizzle + PGlite supports transactions.
Fix: wrap lines 60-164 in `await db.transaction(async (tx) => { ... })` and use `tx` everywhere. Do the Moadian network call OUTSIDE the tx (submit, then save the result in a second short tx) so a relay failure never rolls back a real sale.

### B3. Invoice number / idempotency key comes from `count(*)`, which causes races, reuse, and double or de-duped fiscal submissions (x3)
`app/invoices/new/actions.ts:102-104` had `invoiceNo = "INV-" + (1000 + count(*) + 1)` and `clientRef = "${invoiceNo}-${n+1}"`. Two concurrent (or retried) sales read the same count and produce the same `invoiceNo` (which is UNIQUE, `db/schema.ts:204`), so the second insert throws after stock may have already moved. Worse, `clientRef` is the Moadian `Idempotency-Key` (`relay-adapter.ts:32`), so colliding refs let the relay silently de-dupe a real second invoice. `count(*)` also reuses numbers after any delete, and the seed already occupies `INV-1001..` (`db/seed.ts:198-207`).
Fix: derive `invoiceNo` from the inserted `invoice.id` (or a DB sequence, or a `setting`-counter incremented inside the transaction with `RETURNING`), and use `gen_random_uuid()` for `clientRef`.

### B4. The Moadian line payload leaves out every mandatory money field and puts the VAT RATE in the wrong slot, causing rejections or wrong tax
`app/invoices/new/actions.ts:151-155` built each line as `{ sstid, description:"", am, mu, fee, dis, vrastam: Math.round(b.vat*100) }`. Moadian's per-line body needs `prdis` (gross), `dis` (discount), `adis` (net), `vra` (rate %), `vam` (VAT amount in Rial), and the line total `tbill`, plus invoice-level sums (`tprdis`, `tdis`, `tadis`, `tvam`, `tbill`). Here `vrastam` carries the rate (10), there is no `vam` (the actual VAT in Rial), and no net/gross/bill fields. `relay-adapter.ts:74-83` maps `vrastam -> vra`, so the VAT amount the government computes is never reconciled against what I actually charged.
Fix: build each Moadian line from `computeLine` output (`fee`, `am`, `prdis=gross`, `dis=discount`, `adis=net`, `vra=rate%`, `vam=vat`, `tbill=net+vat`) and add the invoice-level sum fields. Remove the stub-shaped line.

### B5. Server actions have ZERO authorization, so the lowest role can change the catalog, inventory, suppliers, and finance (x1, multiple actions)
Server actions are public POST endpoints, and hiding the nav in `Shell.tsx` is not a guard. None of these call `getSession`/`can`:
- `app/suppliers/actions.ts:12 addSupplier`, `:24 addLedgerEntry` (an employee lacks `suppliers` per `PERMS`, `auth-core.ts:54`, yet could create suppliers and post financial ledger entries).
- `app/products/import/actions.ts:29 importProducts` (completely unauthenticated; it bulk-creates brands/products/SKUs/prices/lots/inventory, sets prices and costs, and injects stock).
- `app/products/new/actions.ts:19 createProduct`, `app/customers/new/actions.ts:15 createCustomer`, `app/invoices/new/actions.ts:35 saveInvoice`, `app/birthdays/actions.ts:9 sendBirthday` (the last one sends SMS, which costs money, to any logged-in caller).
Fix: start every write action with the matching gate, e.g. `if (!can((await getSession())?.role, AREA)) redirect("/");` mapping products to `products`, customers to `customers`, invoices to `sales`, suppliers to `suppliers`, birthdays to `customers`, import to `products` (ideally owner/developer only).

---

## 2. HIGH

### H1. Sessions carry no expiry/issued-at/revocation, and the role is baked into the cookie
`lib/auth-core.ts:22-37`, `lib/auth.ts:15-23`: `SessionData = {uid,name,role}` with no `iat`/`exp`/version. The cookie `maxAge` (30d) is only a browser hint, and `verifySession` never checks time, so a copied cookie is valid forever. Role and name are read from the cookie and never re-read from the DB, so a demoted or `setUserActive`-deactivated user keeps full access until the cookie is gone (a fired employee stays in).
Fix: add `iat` and `exp` to the payload and reject expired tokens. On each request, re-load the user by `uid` and use the DB `role`/`isActive`, not the cookie copy.

### H2. Stock decrement is unguarded and incomplete, so it oversells to negative and never decrements non-lot items (x2)
`app/invoices/new/actions.ts:127-131` only runs the decrement `if (b.dl.lotId && b.dl.boxes)`, so non-tile lines (glue/accessories, `boxes=null`) and any tile sold without a chosen lot never reduce inventory. The `UPDATE ... qtyOnHand - boxes` has no `WHERE qtyOnHand >= boxes`, so stock goes negative silently, which poisons `stockValueRial`/`lowStock` in `getDashboard` (`lib/queries.ts:127-131`). The client `shortLot` warning (`InvoiceEditor.tsx:59`) is only advisory and is never re-checked on the server.
Fix: inside the transaction, decrement by the sell-unit qty for non-lot lines too, use a guarded `UPDATE ... AND qty_on_hand >= ${dec}`, and abort the sale (out of stock) when no row is affected.

### H3. `customer.balanceRial` is shown as truth but is never written outside the seed
`app/customers/page.tsx:38` renders `formatToman(c.balanceRial)`, but nothing in `saveInvoice`, payments, or anywhere outside `db/seed.ts` ever writes `balance_rial`. Credit customers (`creditNetDays > 0`) always show 0 no matter what they owe. That is a silent data-integrity lie in an accounting app.
Fix: either derive the balance in a query (`sum(unpaid invoice totals) - sum(payments)`) or update `balance_rial` inside the invoice/payment transaction. Do not display a field that nothing maintains.

### H4. Credit (نسیه) sales are booked as fully paid, and there is no returns/void path
`app/invoices/new/actions.ts:110-134` hard-sets every sale to `status:"confirmed_paid"`, `paidRial: total`, and writes a full `payment` row even when `method === "credit"`. Receivables never go up and the books overstate cash. There is also no return/credit-note path (Moadian `ins` for اصلاحی/ابطال is never used, `moadianIns` is fixed to 1).
Fix: set `paidRial` from the actual tender (0 for credit), branch `status` by method, increment the receivable/`balanceRial` on credit, and add a return/void action that issues a Moadian correction instead of mutating the original.

### H5. The `products` and `invoices/new` pages have no role guard
`app/products/page.tsx:8` and `app/invoices/new/page.tsx` render for anyone with a session. An accountant lacks `products` in `PERMS` (`auth-core.ts:53`) but can still open `/products` by URL and see cost-derived catalog data. The guard pattern from `reports/page.tsx:20` is just missing.
Fix: add `const s = await getSession(); if (!can(s?.role, "products")) redirect("/");` to these pages (sales-area guard for the invoice page).

### H6. The server trusts client `qty`/`boxes`/`discountPct`/`lotId`, and only re-reads price and VAT
`app/invoices/new/actions.ts:62-82`: the comment says the values are re-read, but only price and VAT actually are. `dl.qty`, `dl.boxes`, and `dl.discountPct` come straight from the client and feed the money and stock math, so a crafted request can set any quantity or discount.
Fix: recompute `qty`/`boxes` on the server from `sqmToCover` + `wastePct` + DB `boxSqm` via `sqmToBoxes`, and bound `discountPct` to [0,100] (see M1).

### H7. Report/board queries load all history into memory and bucket it in JS
`lib/queries.ts:317-327` (`getSalesBoard`) loads every SOLD invoice then `.filter(inPeriod)`, calling `jmonth()` 3x per row, on every dashboard render. `getReportData` (`:242-253`) loads all lines and all invoices with no bound. This gets slower linearly as a shop builds up years of data.
Fix: compute the Gregorian UTC start/end of the current Jalali day/month once and push a date range into SQL (`where(gte(invoice.createdAt, start), lt(..., end))`).

---

## 3. MEDIUM / LOW

### MEDIUM

- **M1. Discount has no clamp, so net/VAT/total can go negative.** `lib/tile.ts:53-56`; `discountPct:150` gives negative VAT, and the UI free-types `discountPct` (`InvoiceEditor.tsx:170`). Fix: clamp `discount = Math.min(discount, gross)` and reject `discountPct` outside [0,100] on the server in `saveInvoice`.
- **M2. Privilege escalation on user creation.** `users/new/page.tsx:31` exposes the `developer` option, and `users/actions.ts:18 createUser` accepts any `role` string with no allow-list and no rank check (`requireUsersAdmin` only checks `can(role,"users")`, which is true for owner). An owner can create a `developer`, or pass a typo role with no PERMS entry. Fix: validate `role` against an allow-list, and only let a `developer` create a `developer`.
- **M3. `setUserActive` lets an owner lock out the developer or other admins.** `users/actions.ts:32` blocks self only in the UI, not in the action. Fix: forbid deactivating an account whose role outranks the actor, and never deactivate the last active developer.
- **M4. Login has no rate limiting or lockout and ships sample creds.** `login/actions.ts:11-21`; weak seeded passwords (`db/seed.ts:66-69`) and sample creds printed on `login/page.tsx:22-27`. Fix: add a per-username throttle/lockout, remove the printed creds from production, and force an owner password change on first login.
- **M5. The header `vatRate` is never set from the lines.** `app/invoices/new/actions.ts:108-112` leaves `invoice.vatRate` at the schema default `0.1000` (`db/schema.ts:210`) even when a product's `moadianVatRate` differs, so the header rate and the per-line VAT disagree on a fiscal doc. Fix: drop the header column, or set it explicitly and assert a single rate per document.
- **M6. `sqmOrdered` is stored as the client `qty`, which throws away the box-vs-sqm distinction.** `app/invoices/new/actions.ts:118,121` set both `qty` and `sqmOrdered` to `dl.qty`. Fix: store `sqmOrdered` from the server-recomputed `sqmToBoxes`.
- **M7. The receipt line "جمع" column shows net (pre-VAT) on a VAT invoice.** `app/invoices/[id]/page.tsx:57` renders `lineTotalRial` (= net, stored at `actions.ts:125`) while VAT is added only in the footer, so the line amounts do not sum to قابل پرداخت and no per-line tax shows. Fix: label the column "مبلغ قبل از مالیات" or show the VAT-inclusive line total.
- **M8. No partial-unique index for the open price row.** `lib/queries.ts:72`, `app/invoices/new/actions.ts:76` join `priceHistory ... isNull(effectiveTo)`; two open rows multiply the product rows or pick a nondeterministic price. Fix: add `UNIQUE (sku_id) WHERE effective_to IS NULL` and `orderBy(desc(effectiveFrom)).limit(1)` defensively.
- **M9. The seed empty-check is too narrow.** `db/seed.ts:16-18` gates re-seed on `count(*) from uom`; if `uom` is ever cleared but `setting` rows stay, the re-seed throws on the UNIQUE `setting.key`. Fix: gate on a dedicated `setting` marker (`seeded=1`) inside a transaction.
- **M10. N+1 line re-fetch in `saveInvoice`.** `app/invoices/new/actions.ts:62-83` does one query per line. Fix: `inArray(sku.id, lineSkuIds)` once into a `Map<skuId, info>`.
- **M11. `getReportData` month sort order comes from "first invoice seen".** `lib/queries.ts:268` uses `d.getTime()` of the first row in the bucket, not the month start, so a backdated profit-only row can mis-order. Fix: set `order` from `newDate(jy, jm-1, 1).getTime()` parsed from the key.
- **M12. Three DB-reading pages are missing `dynamic = "force-dynamic"`.** `customers/new/page.tsx`, `suppliers/new/page.tsx`, `products/import/page.tsx`. Fix: add the export (or document why they are exempt).

### LOW

- **L1. The stub fake taxid shares the real `taxid char(22)` column with no "test mode" warning on the receipt.** `lib/moadian/stub-adapter.ts:21`, receipt `app/invoices/[id]/page.tsx:73`. Fix: filter by `submissionStatus`/`STUB` prefix in exports and badge stub invoices.
- **L2. Toman display truncates sub-10-Rial remainders, but legal totals should use Rial.** `lib/money.ts:12-14` (`Math.trunc`). Fix: render the transmitted/printed legal total with `formatRial`, not Toman.
- **L3. `getDashboard` "stockValue" uses retail price, not cost.** `lib/queries.ts:127-130` overstates the asset value by the full margin (cost exists in `priceHistory.costRial`/`lot.landedCostRial`). Fix: value at cost, or rename it to "retail value of stock".
- **L4. `getSaleItems` sums stock across all locations and ignores `location.isSellable`.** `lib/queries.ts:89-96`. Fix: filter to sellable locations once a second location exists.
- **L5. The password hash has no cost/version tag.** `lib/auth-core.ts:8-20` `scryptSync(pw,salt,64)` (the verify is constant-time, which is good) but the cost cannot be raised later. Fix: store a `scrypt$N$r$p$salt$hash` prefix before shipping to many shops.
- **L6. Middleware checks only that a cookie is present and skips any path containing a dot.** `middleware.ts:8,11`; a garbage cookie passes, and the real validation is left to inconsistent page/action code. Fix: call `verifySession` in the middleware and tighten the dot-skip to a known static-extension allow-list.
- **L7. The `getAgenda` Saturday-first weekday math is correct but undocumented and fragile.** `lib/queries.ts:394-396` (`(getDay(first)+1)%7`). Fix: add a test that pins `firstCol` for known Jalali month starts, plus a comment on the 0=Sun..6=Sat assumption.
- **L8. Seed demo birthday/event days are not clamped to `daysInMonth`.** `db/seed.ts:163-164` (the values stay <=31 by luck, not by design). Fix: clamp to `getDaysInMonth(newDate(...))`.

---

## 4. Comment + Polish Checklist (cosmetic, but worth doing for a clean first impression)

The source is genuinely good and reads like a human wrote it. These are one-to-three-line edits:

- [ ] Drop the unused `useMemo` import. `app/invoices/new/InvoiceEditor.tsx:3` (`computed` is built inline at line 52).
- [ ] Delete the no-op ternary. `lib/money.ts:26` `const body = persian ? grouped : grouped;` -> just use `grouped`. This is the most "unfinished" looking line in the repo.
- [ ] Collapse the duplicated identical JSX branch. `app/invoices/new/InvoiceEditor.tsx:151-159` renders the same `<input>` in both arms of `c.isTile ? (...) : (...)`.
- [ ] Reword the bare `TODO` in shipping code. `lib/moadian/relay-adapter.ts:50` (and the placeholder note at `:64`) -> make it a deliberate integration note and drop the `TODO` token.
- [ ] One-word comment on the `vra`/`vrastam` mapping. `lib/moadian/relay-adapter.ts:81` looks like a typo without it.
- [ ] Add a one-line file-purpose comment to the heavy `app/` files to match the `lib/`/`db/` house style: `invoices/new/actions.ts`, `products/import/actions.ts`, `products/import/ImportClient.tsx`, `reports/page.tsx`, `page.tsx`. (Trivial form pages do not need one; pick one rule and stick to it.)
- [ ] Hoist the duplicated FormData helpers (`s`/`str`/`num`, re-declared in `customers/new/actions.ts:10`, `products/new/actions.ts:10-17`, `suppliers/actions.ts:9-10`, `calendar/actions.ts:11`) into one `formStr`/`formNum` in `lib/utils.ts`.
- [ ] Name the magic stock threshold. `LOW_STOCK_BOXES = 10` is used at `lib/queries.ts:131`, `app/page.tsx:151` (Persian label), `app/products/page.tsx:48`, so the number and label cannot drift.
- [ ] Name the magic birthday window. `BIRTHDAY_RESEND_WINDOW_DAYS = 330` at `lib/queries.ts:420`, with a one-line note on why it is about 330 and not 365.
- [ ] Optional: replace the module-scope `let counter = 1;` (`InvoiceEditor.tsx:22`) with `useRef` or `crypto.randomUUID()`, and pick one comment register per file.

---

## Fix order I used (top-down)

1. B1 (secret): smallest change, biggest risk reduction.
2. B5 + H5 (auth on every write action and privileged page): one pattern repeated.
3. B2 + H2 (transaction wrap + guarded stock decrement): same code block.
4. B3 (invoice number / clientRef): inside the new transaction.
5. B4 + M5 (Moadian line money fields + header rate): same payload builder.
6. H1 (session expiry + DB-side role/active re-check).
7. H3 + H4 (customer balance + credit/returns): receivables correctness.
8. H6 + M1 (server recompute qty/boxes + clamp discount).
9. H7 + M10/M11 (query performance + correctness).
10. The remaining MEDIUM/LOW, then the polish checklist.
