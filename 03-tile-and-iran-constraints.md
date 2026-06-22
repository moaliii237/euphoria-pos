# Tile Industry + Iran Deployment Reference

Reference doc for anyone joining my CRM/invoicing project for my father's tile and ceramics shop in Iran. Read this once, then design the data model and pick the integrations.

Two parts:
- Part A is industry data and process rules. Get these wrong and the shop will reject the system.
- Part B is Iran-specific constraints. Get these wrong and the system will not run, or it gets my dad in trouble with the tax authority.

Written 2026-06-18. Sources cited inline.

---

## Summary

- Tile is sold by square meter (sqm), but it ships in fixed-size boxes (1.0 to 1.5 sqm). Quote in sqm, round to a box, never sell a partial box.
- Every tile order needs cutting waste (default 8 to 12 percent). Quote = covered_sqm * (1 + waste_pct), then round up to whole boxes.
- Lot, caliber, shade variation (V1 to V4), PEI, slip rating (R9 to R13), frost, floor/wall, and rectified-edge are per-SKU attributes. Pro customers ask for them, so the product model must carry all of them.
- A tile shop also sells accessories (glue, grout, spacers, clips). The product model must handle mixed units of measure (sqm, piece, bag, kg, bucket, pack-of-N), not just sqm.
- Iranian prices change every few weeks because of inflation. Store a price history per SKU and lock the price at sale time on the invoice line.
- The calendar must be Jalali in the UI. Store ISO Gregorian UTC internally. Use jalaali-js or date-fns-jalali, do not write your own.
- Currency: store Rial as an integer, display Toman (Rial / 10) with a thousands separator. VAT is a flat 10 percent in 2026.
- The sanctions wall: no Vercel, no AWS billing, no Stripe, no Twilio, no Apple Push. Host inside Iran on Arvan Cloud or ParsPack. Payments via Zarinpal/IDPay/NextPay. SMS via Kavenegar/Melipayamak.

---

## Part A: Tile Industry Data and Process

### 1. Square meter (sqm) as the primary unit of measure

- **What it is.** In tile, the headline quantity is square meters of finished surface, NOT pieces. Customers say "I need 45 sqm for the kitchen." The price is "X Toman per sqm." Piece counts only matter at the warehouse and when rounding boxes.
- **Why it matters.** Hard-coding sqm into the tile line model prevents the most common UoM bug: clerks accidentally selling 30 PIECES when the customer wanted 30 sqm. For a 60x60 tile, that is a 10x error.
- **Conversion rules.**
  - Piece area = (length_cm * width_cm) / 10000 sqm. Example: a 60x60 tile is 0.36 sqm.
  - Pieces per box = a manufacturer-set number (commonly 4, 6, 8, 11, 22). Box sqm = pieces_per_box * piece_area.
  - Boxes per pallet = manufacturer-set (commonly 32, 40, 48).
  - Pallet sqm = boxes_per_pallet * box_sqm.
- **Internal SoT.** Store sqm as `DECIMAL(12,4)`. Float will bite at month-end totals. Same goes for piece area and box sqm. Compute on the fly only if you must.
- **"sqm to order" formula.** Given `covered_sqm` from the customer and `waste_pct` (default 0.10):
  ```
  needed_sqm   = covered_sqm * (1 + waste_pct)
  boxes_needed = ceil(needed_sqm / box_sqm)
  ordered_sqm  = boxes_needed * box_sqm
  ```
  `ordered_sqm` is what the customer pays for and what leaves the warehouse.
- **DB model.**
  ```
  product (
    id, sku, name, brand_id, format_id,
    piece_length_cm DECIMAL(6,2),
    piece_width_cm  DECIMAL(6,2),
    piece_area_sqm  DECIMAL(8,4),  -- denormalised
    pieces_per_box  INT,
    box_sqm         DECIMAL(8,4),  -- denormalised
    boxes_per_pallet INT
  )
  ```
- **Example.** Customer needs 25 sqm. Default waste 10 percent. Box is 1.44 sqm. needed = 27.5, boxes = ceil(27.5 / 1.44) = 20, ordered = 28.8 sqm. UI says "you need 20 boxes (28.8 sqm). 3.8 sqm of waste/spare included."

### 2. Cutting waste percentage

- **What it is.** When tile is cut to fit walls, corners, and pipe penetrations, 8 to 12 percent of the material is lost. Diagonal layouts go to 15 percent. Hex and picket can hit 20 percent.
- **Why it matters.** If the system quotes exactly covered_sqm, the customer comes back angry mid-job. If it always quotes 20 percent extra, the clerk loses the sale.
- **DB.** Store as a settings default and a per-line override.
  ```
  settings (default_waste_pct DECIMAL(4,2) DEFAULT 0.10, ...)
  invoice_line (..., waste_pct DECIMAL(4,2), covered_sqm DECIMAL(10,2), ordered_sqm DECIMAL(10,2))
  ```
- **UI.** Two inputs: "area to cover (sqm)" and "waste %". Live preview: "you need 20 boxes (28.8 sqm), including 10% cutting waste". A small select for layout pattern (straight / diagonal / hex / picket) that auto-suggests the waste default.

### 3. Box and pallet rounding

- **What it is.** Tile only ships in boxes. You cannot break a box and resell half. Pallets are convenience for trucking; box is the atomic unit.
- **Why it matters.** Stock is counted in boxes. Selling 23.4 sqm of a 1.44 sqm box is meaningless: you must sell 17 boxes (24.48 sqm) and the customer pays for 24.48.
- **Math.** Always `ceil`, never `round`. Display both: "20 boxes = 28.8 sqm". Allow a "pallet pricing" tier if `boxes_needed >= boxes_per_pallet`.
- **DB.** Stock unit is INT boxes. sqm is derived. Stock movements record `delta_boxes`.
  ```
  stock (product_id, lot_id, location_id, boxes_on_hand INT, last_count_at TIMESTAMPTZ)
  ```

### 4. Lot / batch number

- **What it is.** A code printed on every box, e.g. `L23-A07-2025-04`. Identifies a single production batch. Same product, two lots = the same recipe fired on different days. Visible color and tone differences are common.
- **Why it matters.** A customer who buys 25 sqm of "Mocha 60x60" today and 5 sqm next week needs both deliveries from the SAME lot. Mixing lots in one installation looks like a defect. Pro customers reject mixed-lot deliveries.
- **DB.** Lot is a first-class entity, not a string field.
  ```
  lot (id, product_id, lot_code, received_at, supplier_lot_ref, notes)
  stock_movement (id, product_id, lot_id, location_id, delta_boxes, reason, ref_invoice_id, at TIMESTAMPTZ)
  invoice_line (..., lot_id NULL)  -- nullable for accessories and quotes
  ```
- **UI.** When picking a product on an invoice line, surface available lots with on-hand boxes. If the same customer bought this SKU before, default to their previous lot if still in stock and show a warning otherwise: "Last time this customer bought lot L23-A07. That lot is out. New lot L24-B02 may differ in shade."

Refs: Ingofloor on lot/shade overview, ANSI A137.3.

### 5. Caliber

- **What it is.** Nominal vs actual size. A "60x60" tile fired in a kiln shrinks unevenly, so the factory sorts the finished tiles into caliber classes (often labelled 0-9 or A-D). Caliber 6 might be 596x596 mm, caliber 7 might be 598x598 mm.
- **Why it matters.** Mixing calibers in one installation produces visible misalignment, especially with thin grout joints (typical for rectified tile). Same lot does NOT guarantee same caliber.
- **DB.** Caliber is per-lot or per-box, not per-SKU. Track on the lot record. For very pro shops, sub-divide stock by `(lot, caliber)`.
  ```
  lot (..., caliber VARCHAR(8))  -- simple case
  -- pro case:
  stock (product_id, lot_id, caliber, boxes_on_hand)
  ```
- **Example.** Italon Ceramica labels a 60x60 caliber 6 as 596x596 mm actual. Storing this lets the UI warn "this customer's previous order was caliber 6, current stock is caliber 7 (598 mm). Mixing not recommended."

Refs: Italon Ceramica blog on shade/caliber.

### 6. Shade variation rating (V1 to V4) per ANSI A137.1

- **What it is.** A label that tells the buyer how much each tile in the series differs from its neighbours.
  - **V1** Uniform appearance. Almost identical tiles.
  - **V2** Slight variation. Subtle differences in tone.
  - **V3** Moderate variation. Visible differences in shade and pattern.
  - **V4** Substantial variation. Random color and texture, e.g. zellige and artisanal majolica.
- **Why it matters.** Sets customer expectations and the layout plan. A V4 series needs box-by-box dry layout before grouting. Selling a V4 to a customer who expects V1 is a return.
- **DB.** Per-SKU.
  ```
  product (..., shade_variation VARCHAR(2) CHECK (shade_variation IN ('V1','V2','V3','V4')))
  ```
- **UI.** Show as a badge on product cards and on the invoice line. Required field at SKU creation.

Refs: ANSI A137.3-2017 (Republic Elite PDF), Ceramic Tile Foundation.

### 7. Floor vs Wall flag

- **What it is.** A tile that passes the floor wear test (PEI III+, slip rating, water absorption) versus a wall-only tile (thinner, no slip rating). Some tiles do both.
- **Why it matters.** Selling a wall tile as floor is a safety hazard and a guaranteed return.
- **DB.** Use a small enum that allows both.
  ```
  product (..., usage VARCHAR(8) CHECK (usage IN ('floor','wall','both','outdoor')))
  ```
- **UI.** Filter on product browser. Hard warning if the clerk tries to put a `wall` tile on a "floor area" line.

### 8. Frost resistance flag

- **What it is.** A boolean: is this tile rated for freeze/thaw cycles? Required for outdoor floors, balconies, terraces. Tested per ISO 10545-12.
- **Why it matters.** Iran has cold winters in Tabriz, Mashhad, Tehran (sub-zero). A non-frost-rated outdoor floor cracks in the first frost.
- **DB.** `product.frost_resistant BOOL DEFAULT FALSE`.
- **UI.** Badge "FR" on cards. Filterable.

### 9. Slip rating R9 to R13 (DIN 51130)

- **What it is.** Floor tile slip resistance from oil-ramp testing.
  - R9: 6 to 10 degrees of tilt. Dry indoor.
  - R10: 10 to 19 degrees. Kitchens, entrances.
  - R11: 19 to 27 degrees. Bathrooms, garages.
  - R12: 27 to 35 degrees. Commercial kitchens, industrial.
  - R13: 35+ degrees. Slaughterhouses, swimming pool decks.
- **Why it matters.** Hospitality and commercial customers will not buy a floor tile without an R rating. Residential customers usually want R10 minimum for a bathroom.
- **DB.** `product.slip_rating VARCHAR(3) CHECK (slip_rating IN ('R9','R10','R11','R12','R13'))`.
- **UI.** Required for any product where `usage IN ('floor','both','outdoor')`.

Refs: Keope magazine on R11 outdoor, Sicer blog on R9, Solidshape guide.

### 10. PEI rating (Porcelain Enamel Institute) I to V

- **What it is.** Wear resistance for floor tile. Rotates an abrasive wheel against the surface and measures damage.
  - **PEI 0** Wall only.
  - **PEI I** Very light floor traffic (residential bath).
  - **PEI II** Light floor traffic (bedroom, residential bath).
  - **PEI III** Moderate floor traffic. ALL residential.
  - **PEI IV** Heavy floor traffic. Light commercial (cafes, offices).
  - **PEI V** Heavy commercial (airports, shopping malls).
- **Why it matters.** A PEI II in a kitchen will visibly wear within a year. A PEI V on a residential wall is overspec, expensive, and ugly.
- **DB.** `product.pei_rating SMALLINT CHECK (pei_rating BETWEEN 0 AND 5)`.

Refs: Apollo Tile guide, Home Depot label info PDF, The Spruce guide.

### 11. Mohs hardness rating

- **What it is.** Scratch resistance scale 1 to 10. Ceramic tile is typically 5 to 7, porcelain 7 to 8. Marble is 3 to 4.
- **Why it matters.** Floor that gets dragged furniture, grit, or steel-toed boots wants Mohs 6+. Many catalogs print it on the box.
- **DB.** `product.mohs_hardness SMALLINT CHECK (mohs_hardness BETWEEN 1 AND 10)`.
- **UI.** Show on the product detail page next to PEI.

### 12. Rectified edge vs cushion edge

- **What it is.** After firing, the tile is either left as-is (cushion / pillow edge, slightly rounded) or run through a diamond saw to make the edges perfectly square and uniform (rectified).
  - **Rectified** allows narrow grout (1.5 to 2 mm) and clean modern look. Costs more. Sensitive to substrate flatness.
  - **Cushion** uses wider grout (3 to 5 mm). Cheaper to install. More forgiving substrates.
- **Why it matters.** Determines spacer size and bag count. Determines installer skill and cost.
- **DB.** `product.edge_type VARCHAR(10) CHECK (edge_type IN ('rectified','cushion'))`.
- **UI.** Visible attribute. When selecting accessories at quote time, suggest 1.5 mm spacers for rectified, 3 mm for cushion by default.

Refs: Town Square Floors article.

### 13. Mixed UoM products (glue, grout, spacers, clips)

- **What it is.** A tile shop sells more than tile.
  - Glue (thinset): bag of 25 kg, or bucket of 5 kg.
  - Grout: bag of 1, 2, 5 kg.
  - Spacers: bag of 100, 250, 500.
  - Leveling clips: pack of 100 or 250, plus a separate pack of wedges.
  - Trim/profile: linear meter or piece.
- **Why it matters.** A "qty in sqm" line for spacers is nonsense. The product model needs flexible UoM.
- **DB.** Two-layer model:
  ```
  uom (id, code, name, category)  -- 'sqm','piece','kg','bag','bucket','pack','m_linear'
  product (
    id, sku, ...,
    primary_uom_id INT REFERENCES uom(id),
    sell_in_uom_id INT REFERENCES uom(id),  -- 'bag' for grout
    uom_pack_size DECIMAL(10,3) DEFAULT 1   -- e.g. 25 kg per bag
  )
  invoice_line (..., uom_id INT, qty DECIMAL(12,3))
  ```
  Money side: `unit_price` is per `sell_in_uom`. Stock side: track in the smallest unit (kg, piece) and derive bags.
- **UI.** When the clerk picks a product, the qty input adapts: "sqm" for tile, "bag" for grout, "pack of 100" for spacers. Display the pack size next to the qty input so the clerk does not double-count.

### 14. Installer / contractor commission

- **What it is.** A lot of tile is sold via an installer or contractor who brings the customer in. The shop pays the installer 3 to 10 percent of the tile portion of the invoice (some shops also include accessories, most do not).
- **Why it matters.** Without this tracked, my dad reconciles commissions on paper at month-end and gets them wrong. Then the installers go to a competitor.
- **DB.**
  ```
  installer (id, name, phone, default_commission_pct DECIMAL(4,2))
  invoice (..., installer_id NULL, commission_pct DECIMAL(4,2), commission_base VARCHAR(16))
  -- commission_base: 'tile_only' or 'tile_plus_acc'
  commission_payout (id, installer_id, amount_rial, paid_at, ref_invoices JSONB)
  ```
- **UI.** On invoice creation: "Introduced by?" with autocomplete. Commission preview: "Installer earns 5%, ~1,250,000 Toman." Monthly report by installer.

### 15. Sample loan tracking

- **What it is.** Customers borrow physical sample tiles (1 or 2 pieces) to take home and look at under their own light. They are supposed to bring them back. They often do not.
- **Why it matters.** Without tracking, the showroom slowly loses every sample. Bad for sales.
- **DB.**
  ```
  sample_loan (
    id, customer_id, product_id, lot_id NULL,
    pieces INT, loaned_at, due_back_at,
    returned_at NULL, condition_on_return VARCHAR(64) NULL,
    notes TEXT
  )
  ```
- **UI.** "Lend sample" action on the customer record. Overdue sample loans surface on the dashboard. SMS reminder template ("your borrowed sample is overdue, please return or buy 1 box").

### 16. Multi-brand SKU

- **What it is.** Two different factories sell a product called "Mocha 60x60". They are different physical products with different prices, lots, calibers. They are NOT the same SKU.
- **Why it matters.** Collapsing on name gives wrong stock, wrong price, wrong reports.
- **DB.** SKU is the primary key, not name. Brand is a first-class attribute. Index `(brand_id, name)` for uniqueness inside a brand, NOT globally.
  ```
  brand (id, name, country, is_own_brand BOOL)
  product (
    id, sku VARCHAR(32) UNIQUE,
    brand_id INT REFERENCES brand(id),
    name VARCHAR(128),
    ...
    UNIQUE (brand_id, name)
  )
  ```
- **UI.** Product browser groups by brand first, name second. Search "Mocha 60x60" returns both, clearly labelled "Brand A" and "Brand B". On the invoice, the brand is always printed next to the name.

### 17. Price list versioning under inflation

- **What it is.** Iranian tile prices change every 2 to 8 weeks because rial inflation runs hot. An invoice issued today at 4,500,000 Toman/sqm must NOT retroactively become 5,200,000 when prices update next month.
- **Why it matters.** Old invoices, refunds, warranties, and quotes-still-open must lock in the price at the time of sale. Destructive UPDATE on `product.price` breaks every historical record and every still-open quote.
- **DB.** Append-only price history table.
  ```
  product_price (
    id, product_id, uom_id,
    unit_price_rial BIGINT,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to   TIMESTAMPTZ NULL,
    source VARCHAR(32),  -- 'manual','price_list_v23'
    created_by INT
  )
  -- one row per price change. effective_to NULL = current.

  invoice_line (
    ..., unit_price_rial BIGINT, price_version_id INT
  )
  -- snapshot the price at invoice creation. NEVER recompute from product later.
  ```
- **UI.** Price list management screen with effective-from date picker. Quote-to-invoice conversion shows "this quote was at the old price, accept new price or honor old?". Reporting: revenue by month always uses the snapshot price.

---

## Part B: Iran-Specific Constraints

### 1. Jalali (Shamsi) calendar

- **What it is.** Iran's civil calendar. Solar Hijri. Year starts on Nowruz (around 20-21 March Gregorian). 2026-06-18 Gregorian = 1405-03-28 Jalali.
- **Why it matters.** All printed dates in Iran are Jalali. My dad cannot read "2026-12-15". He reads "1405/09/24". The receipt, the dashboard, and every list must display Jalali by default.
- **Storage rule.** Store ALL timestamps in ISO 8601 UTC. NEVER store a Jalali string in the DB. Convert only at render time.
- **Libraries.**
  - `jalaali-js` (https://github.com/jalaali/jalaali-js) low-level conversion (Borkowski algorithm). Tiny.
  - `moment-jalaali` (https://github.com/jalaali/moment-jalaali) moment.js plugin. Heavy, but works.
  - `date-fns-jalali` (https://www.npmjs.com/package/date-fns-jalali) modern, tree-shakable. Preferred for new React apps.
  - `dayjs-jalali` lightweight dayjs plugin.
  - `persian-date` standalone, big API.
  - Native `Intl.DateTimeFormat('fa-IR-u-ca-persian', {...})` works in modern browsers for display only. No arithmetic, no parsing.
- **Recommendation.** date-fns-jalali for React 18+ with date-fns ecosystem (TanStack Query, RHF resolvers). Fall back to jalaali-js for pure conversions in backend code.
- **Example (display).**
  ```ts
  import { format } from 'date-fns-jalali'
  format(invoice.created_at, 'yyyy/MM/dd HH:mm')  // -> '1405/03/28 14:32'
  ```

### 2. Persian (Farsi) RTL UI

- **What it is.** Persian script is right-to-left. The browser needs to know.
- **CSS.** Set `dir="rtl"` on `<html>` (or scope on a layout wrapper for hybrid pages). All flexbox, grid, and logical properties (`margin-inline-start`, `padding-inline-end`) flip automatically.
- **Tailwind.** Use logical properties (`ms-4`, `me-2`, `ps-3`, `pe-3`, `text-start`, `text-end`) NOT directional (`ml-4`, `mr-2`). Tailwind v3.3+ has these. Also `dir` variant: `dir-rtl:rotate-180` for icons that point sideways.
- **RTL-aware React libraries.**
  - shadcn/ui: yes, built on Radix which respects `dir`.
  - Chakra UI: yes, native RTL support.
  - MUI: yes, via `<ThemeProvider theme={createTheme({ direction: 'rtl' })}>` plus `stylis-plugin-rtl`.
  - Mantine: yes, `<MantineProvider dir="rtl">`.
  - Ant Design: yes, `<ConfigProvider direction="rtl">`.
- **Gotchas.** Icons that imply direction (arrow-right for "next") must mirror. Numbers stay LTR inside an RTL paragraph (CSS handles via bidi automatically). Tables: header order is reversed.

### 3. Persian fonts

All free, open licenses, embed via `@font-face` and self-host (CDNs may be blocked).

- **Vazirmatn** (https://github.com/rastikerdar/vazirmatn) most popular modern choice. Variable font, multiple weights, also has UI and FD (Farsi-digits) variants. SIL OFL 1.1.
- **Vazir** (older, predecessor of Vazirmatn, https://github.com/rastikerdar/vazir-font).
- **Yekan** / Yekan Bakh (https://github.com/rastikerdar/yekan-bakh-font) clean modern UI font.
- **IRANSans** (https://fontiran.com) widely used in print, has a licensing wrinkle for commercial use, check.
- **Shabnam** (https://github.com/rastikerdar/shabnam-font) friendly, slightly rounded.
- **Sahel** (https://github.com/rastikerdar/sahel-font) common alternative.

Self-host woff2, include the Persian-digit subset when you do not want Latin digits to leak in.

### 4. Persian and Arabic digits handling

- **What it is.** The user types Persian digits (۰۱۲۳۴۵۶۷۸۹) or Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩). Your numeric inputs expect Latin (0123456789). Without conversion, `Number("۱۲۳۴۵")` is `NaN`.
- **Library.** `@persian-tools/persian-tools` (https://github.com/persian-tools/persian-tools).
- **API examples.**
  ```ts
  import { digitsFaToEn, digitsArToEn, addCommas, numberToWords } from '@persian-tools/persian-tools'

  digitsFaToEn('۱۲۳۴۵')   // '12345'
  digitsArToEn('٤٥٦')      // '456'
  addCommas(45000000)      // '45,000,000'
  numberToWords(45000)     // 'چهل و پنج هزار'
  ```
- **UX rule.** Accept both on input (auto-convert in `onChange`). Render in whichever the user prefers (a settings toggle: Persian digits vs Latin digits). Store as Latin/integer.

### 5. Currency display: Toman vs Rial

- **What it is.** Iran's official currency is the Rial. Everyone, on the street and in the shop, talks in Toman. 1 Toman = 10 Rial. A 5 million Toman tile job is 50 million Rial.
- **Storage.** Store as Rial integer (`BIGINT`). NEVER float, NEVER Toman. Reasons:
  - Float fails at addition of large sums (rial figures are in the 10^9 range).
  - If the official redenomination ever lands (Rial -> Toman officially), one-pass conversion. If you stored Toman, you have to multiply or divide everything and audit it.
- **Display.** Convert to Toman in the UI (`rial / 10`) and add thousands separators. Optionally show the unit label "تومان".
- **Formatter.**
  ```ts
  function toToman(rial: bigint): string {
    const toman = Number(rial / 10n)
    return new Intl.NumberFormat('fa-IR').format(toman) + ' تومان'
  }
  toToman(15_000_000n)  // '۱٬۵۰۰٬۰۰۰ تومان'
  ```
- **UI patterns.** Use "میلیون" (million) shortening in summary cards: 1,500,000,000 Rial -> "150 میلیون تومان".

### 6. VAT (Maliat bar arzesh afzoodeh)

- **Current rate.** 10 percent in 2026. Parliament rejected a proposed hike to 12 percent in the 2026 budget. Source: vatupdate.com Jan 2026.
- **Receipt.** VAT must appear as a separate line at the bottom: subtotal, VAT 10%, total. Without it, B2B customers cannot reclaim it from the tax authority.
- **Threshold for compulsory registration.** Set by Iran's tax authority and adjusted yearly. As of 2026, businesses registered in the مودیان system are required to issue electronic VAT invoices regardless of revenue tier. In practice a tile shop's turnover is well above any small-business exemption, so assume it is in scope. Confirm with my dad's accountant.
- **DB.**
  ```
  invoice (
    ..., subtotal_rial BIGINT, vat_rate DECIMAL(4,2), vat_rial BIGINT, total_rial BIGINT
  )
  ```
- **UI.** Default `vat_rate = 0.10`. Allow override per invoice for VAT-exempt categories (rare for tile, but exists for certain construction projects).

Sources: TaxAtlas Iran, Trading Economics, vatupdate.com Jan 2026.

### 7. Iranian payment gateways

All accept Iranian cards (Shetab network). None talk to Stripe.

| Gateway | Site | Fee (approx) | Notes |
|---|---|---|---|
| Zarinpal | https://www.zarinpal.com | ~1% per txn | Most popular for SMBs. Easy onboarding. REST + SDKs (PHP, Node, Python). Settlement T+1. |
| IDPay | https://idpay.ir | ~1% per txn | Modern API, good docs, sandbox. Settlement daily. |
| NextPay | https://nextpay.org | ~1% | Solid REST API. |
| Pay.ir | https://pay.ir | ~1% | One of the older players. |
| Bahamta | https://bahamta.com | Negotiated | Used for direct card-to-card and SaaS. |
| Mellat / Saderat / Parsian | Bank-direct PSPs (https://behpardakht.com etc.) | Negotiated | For high-volume, lower fees. Onboarding is heavier (corporate docs). |

Unified SDK across all of them: `iran-pay` Rust crate (docs.rs/iran-pay). Demonstrates the API shape for Node devs.

REST shape (Zarinpal sandbox example):
```
POST https://sandbox.zarinpal.com/pg/v4/payment/request.json
{
  "merchant_id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "amount": 50000,            // Toman in Zarinpal API (read the docs of each gateway!)
  "callback_url": "https://shop.ir/pay/callback",
  "description": "Invoice 1842"
}
-> { "data": { "authority": "A0000...", "code": 100 } }
-> redirect user to https://sandbox.zarinpal.com/pg/StartPay/{authority}
-> on return: POST /payment/verify.json with { authority, amount }
```

Watch the amount unit per gateway. Zarinpal historically takes Toman in the API. IDPay takes Rial. Get this wrong and you charge 10x.

**Recommendation for this app.** IDPay or Zarinpal for SaaS mode. For the in-shop POS, my dad does not need a gateway: card payments go through the standalone POS terminal sold by the acquirer bank (Mellat, Saman, Parsian, etc.), and the system just records the receipt number.

### 8. Iranian SMS gateways

| Gateway | Site | Notes |
|---|---|---|
| Kavenegar | https://kavenegar.com | Most popular. REST + SDKs for PHP, Node, Python, Java, .NET, Go. Excellent docs (en + fa). Template-based and freeform. |
| Melipayamak | https://melipayamak.com | Long established. SOAP and REST. |
| SMS.ir | https://sms.ir | Web service, REST, good Persian docs. |
| Farapayamak | https://farapayamak.ir | Similar offering. |
| Ghasedak | https://ghasedak.me | Newer, modern API. |

Kavenegar SDKs: `kavenegar-node`, `kavenegar-python` (pip), `kavenegar/php` (packagist). MCP server exists too.

REST example (Kavenegar, send one SMS):
```
GET https://api.kavenegar.com/v1/{API-KEY}/sms/send.json
  ?receptor=09121234567
  &sender=10004346
  &message=فاکتور%20شما%20آماده%20است

# Template-based (OTP, transactional):
GET https://api.kavenegar.com/v1/{API-KEY}/verify/lookup.json
  ?receptor=09121234567
  &token=123456
  &template=invoice-ready
```

**Recommendation for this app.** Kavenegar template API for transactional SMS (invoice ready, payment received, sample loan overdue). Templates are pre-approved by the carrier and dodge filtering.

### 9. Iranian hosting / VPS / object storage

| Provider | Site | Strengths |
|---|---|---|
| Arvan Cloud | https://www.arvancloud.ir | Largest. VPS, CDN, managed Postgres, S3-compatible object storage, k8s. EU-style pricing (€/mo). |
| ParsPack | https://parspack.com | VPS, dedicated, colo. Lower cost than Arvan. |
| Server.ir | https://server.ir | VPS, dedicated. Long-standing. |
| IranServer | https://iranserver.com | VPS, hosting. |
| Tosinso | https://tosinso.com | Cloud-style. |
| ITPiran | https://itpiran.net | VPS from ~750k Toman/mo for 1 vCPU / 512 MB / 10 GB SSD. |

Arvan Cloud object storage pricing (en.arvancloud.ir/pricing/cloud-storage as of 2026): Basic free tier, Growth €9/mo, Pro €99/mo. Managed DB SSD storage from €0.19/GB/mo. Both accept Rial and Iranian card payment, so my dad can pay without needing a VPN.

**Recommendation.** Arvan Cloud for production (S3-compatible object storage = backups, managed Postgres = no ops). ParsPack as cheaper alternative if cost-sensitive. Both host inside Iran -> fast for shop LAN and Iranian customers, but anyone outside Iran (you, the dev) may need a VPN or domestic SSH jump to admin.

### 10. Sanctions blockers (what NOT to use)

US sanctions (OFAC + EAR) block service to Iran. Iranian IPs are firewalled by the providers themselves. Even with a VPN, billing usually fails because no foreign payment card.

| Service | Status | Workaround if any |
|---|---|---|
| Vercel | Blocked. Random outages even with VPN. | Host on Arvan Cloud or self-managed Next.js on VPS. |
| Netlify | Blocked. | Self-hosted static + Caddy/Nginx. |
| AWS | Account creation and billing blocked. Some services run if you already had an account. | Arvan Cloud (S3-compatible). |
| GCP | Blocked. Firebase free tier reachable via VPN, paid blocked. | Self-host or Arvan. |
| Azure | Blocked. | Self-host. |
| Stripe | Blocked. | Zarinpal, IDPay, NextPay for Iranian cards. |
| PayPal | Blocked. | Crypto for non-Iranian customers, otherwise n/a. |
| SendGrid | Account blocked. API key from outside sometimes works but ToS violation. | Resend (Cloudflare-hosted, sometimes works), self-hosted Postal/Postfix, or Iranian transactional providers. |
| Mailgun | Blocked. | Same. |
| Twilio | Blocked. | Kavenegar, Melipayamak, SMS.ir. |
| Auth0 | Free tier reachable via VPN, paid blocked. | Roll auth (Lucia/auth.js with local DB), or Clerk free tier with caveats. |
| Firebase | Free tier reachable, GCP-paid blocked. | Self-host Postgres + auth. |
| Apple Push (APNS) | Blocked for Iranian developer accounts. | Manual web push (WebPush, VAPID) or FCM relay. |
| Apple App Store | Iranian developer accounts cannot register. | Iranian app stores (see 13 below) or PWA. |
| Google Play | Iranian developers blocked from publishing. Iranian users can install. | Iranian app stores or sideload. |
| GitHub | Largely works, free private repos OK. GitHub Actions has some metered limits. Codespaces/Copilot blocked. | Self-host runners on VPS in Iran. |
| npm | Public registry reachable. Private packages and npm Pro blocked. | Verdaccio self-hosted. |
| ChatGPT/Anthropic API | Blocked at the source. | Use Iranian LLM gateways like API Gilas or Avalai or run local. |

References: abhs.in 2026 article on Iran sanctions, GitHub issue #5891 on Vercel.

### 11. Receipt printing (ESC/POS thermal)

- **What it is.** Almost all shop receipt printers are 58 mm or 80 mm thermal that speak ESC/POS (Epson Standard Code for POS), a binary protocol.
- **Common brands in Iran.** Oscar, Bixolon, Star Micronics, Epson TM-T20 series, Rongta, Xprinter.
- **Libraries.**
  - Node: `node-thermal-printer` (https://www.npmjs.com/package/node-thermal-printer) supports network, USB, serial. RTL Persian needs the right codepage (CP864 for Arabic, or render as raster image for cleanest result).
  - Python: `python-escpos` (https://github.com/python-escpos/python-escpos).
  - .NET: ESC/POS .NET, OpenPos.
- **Persian text gotcha.** Many cheap thermal printers do NOT have a Persian-shaped font built in. The reliable path is to render the receipt as an image (using a Persian font like Vazirmatn) and send it as a raster bitmap. Slightly slower, but always correct shape and bidi.
- **Recommended approach.** Render the receipt HTML in a hidden iframe / Puppeteer, screenshot, send as raster via ESC/POS. Trades CPU for visual correctness.

### 12. Persian text in PDF generation

- **pdfmake** (https://pdfmake.github.io) works for Persian with an embedded font. Use `@digicole/pdfmake-rtl` (https://www.npmjs.com/package/@digicole/pdfmake-rtl) for automatic RTL detection and table column reversal. Or embed Vazirmatn manually and set `alignment: 'right'` everywhere.
- **Puppeteer / Playwright print-to-PDF.** Easiest path. Render the receipt as RTL HTML with @font-face Vazirmatn, then `page.pdf()`. Picks up CSS, bidi, ligatures, and is what most modern Iranian SaaS uses.
- **wkhtmltopdf.** Works but ancient WebKit. Persian shaping works if the font is installed system-wide and `font-family: 'Vazirmatn'`. Tested less in 2026.
- **Server PDF gen on Iran VPS.** Puppeteer + Chromium + Vazirmatn .ttf installed at `/usr/share/fonts/`. Container image around 800 MB. Acceptable.

### 13. Iranian app stores (for distribution)

If a mobile variant ships:

- **Bazaar (Cafe Bazaar)** (https://cafebazaar.ir) the dominant Iranian Android store. Pure equivalent of Google Play. Has its own monetization and billing. Most apps publish here first.
- **Myket** (https://myket.ir) second largest Android store.
- **Charkhune** (https://charkhune.com) carrier-aligned (MCI) store.
- **Sibapp / Sibche** (https://sibapp.com) iOS sideload store via enterprise certs. Slightly grey-area but used widely because Apple does not allow Iranian devs.
- **Anardoni** smaller Android store.

If there is a mobile version, it is Android-first. A PWA installed from the browser is the simplest path and skips the store review.

### 14. Iran tax reporting (سامانه مودیان)

- **What it is.** سامانه مودیان (samane-ye moodian), the Taxpayer Portal. Operated by the Iranian National Tax Administration. Businesses in scope must issue **electronic VAT invoices** through approved software, and the invoice is transmitted in real time to the tax authority.
- **Why it matters.** Issuing paper-only invoices to a B2B customer who needs to claim VAT input is, in 2026, no longer acceptable. As real-time invoice validation rolls out, non-conforming invoices may be rejected. Even small shops are progressively required to enroll.
- **Threshold.** Iran has rolled out the system in waves. As of 2026 reporting, it covers a broad set of taxpayers; "small natural persons" still get exemptions, but a tile shop with steady revenue almost certainly does not qualify for the smallest exemption. **Action: confirm with my dad's accountant whether the shop is already enrolled.**
- **Adjacent system.** پایانه‌های فروشگاهی (POS terminal reporting): the in-shop card POS terminal already reports each transaction to the tax authority. The CRM must reconcile its own "card received" event against the POS settlement report.
- **Integration shape.** سامانه مودیان exposes a SOAP/REST API for invoice submission. Most Iranian SaaS plug into a certified intermediary (e.g., Sepidar, Hamkaran System, Holoo bridges) rather than calling the gov endpoint directly, because the certification process is heavy.
- **DB.** Plan for an `invoice_tax_submission` table from day one even if unused:
  ```
  invoice_tax_submission (
    id, invoice_id,
    submission_status VARCHAR(16),  -- 'pending','sent','accepted','rejected'
    tax_reference_code VARCHAR(64),
    submitted_at TIMESTAMPTZ,
    response_payload JSONB,
    error_text TEXT
  )
  ```
- **Sources.** SystemGroup blog (systemgroup.net/knowledge-network/registration-in-the-tax-system), Sepidar (sepidarsystem.com/blog/tax-system-registration), OpenPR 2026 report.

### 15. Internet reliability in Iranian shops -> offline-first

- **Reality.** Iranian internet is regularly throttled (especially during political moments), and DNS / TLS interception breaks foreign CDNs intermittently. Shop-floor PCs lose connection for hours.
- **Implication.** A pure cloud app is useless when the shop loses internet. My dad cannot tell a customer "come back tomorrow, the system is offline."
- **Patterns that work.**
  - PWA with IndexedDB / sql.js / SQLite (via wa-sqlite or Tauri) on the client. All reads/writes go to local. A background sync worker pushes to the server when connection returns.
  - Sync engine choices: PouchDB with CouchDB (well tested), ElectricSQL (modern, has a Postgres backend), Replicache, or Yjs for the collaborative pieces.
  - Conflict policy: tile shop is rarely simultaneous edits, so last-write-wins with a server-side audit log is fine for v1.
  - Receipt printing must work offline (ESC/POS over USB or LAN).
- **Implication for architecture.** Build the CRM as a local-first PWA on top of a small Iran-hosted server (Arvan Cloud or ParsPack). Server is for sync, backups, and reporting from home. Shop laptop must keep selling even with the cable unplugged.

---

## Required data fields and external integrations for the build

### Data model checklist (Part A distilled)

Tile product MUST carry:
- sku (unique), name, brand_id (NOT name as PK)
- format_id (15x15, 60x60, 10x40, hex, picket, mosaic...)
- piece_length_cm, piece_width_cm, piece_area_sqm (derived)
- pieces_per_box, box_sqm (derived), boxes_per_pallet
- shade_variation (V1/V2/V3/V4)
- usage (floor/wall/both/outdoor)
- frost_resistant (bool)
- slip_rating (R9..R13, nullable for wall)
- pei_rating (0..5, nullable for wall)
- mohs_hardness (1..10, optional)
- edge_type (rectified/cushion)
- primary_uom, sell_in_uom, uom_pack_size (for accessories)

Stock MUST carry:
- product_id, lot_id, location_id, boxes_on_hand
- caliber on the lot (or stock row if pro mode)
- stock_movements append-only

Customer MUST carry:
- phone (unique, normalised to E.164 +98...)
- first_name, last_name, address blocks
- introduced_by (installer_id, nullable)
- credit_limit_rial, balance_rial

Invoice line MUST carry:
- product_id, lot_id (nullable for quotes/accessories)
- uom_id, qty (in that uom)
- covered_sqm, waste_pct, ordered_sqm (for tile lines)
- unit_price_rial (snapshot, NOT pulled live from product)
- price_version_id (FK to product_price)
- discount_rial AND discount_pct (both, redundant but explicit)
- line_total_rial

Invoice MUST carry:
- state enum (draft, quote, confirmed_paid, confirmed_deposit, delivered, returned, cancelled, voided)
- subtotal_rial, vat_rate, vat_rial, total_rial
- installer_id (nullable), commission_pct, commission_base
- payment_method (cash/card/transfer/mixed)
- payments[] table (deposits + balances, allows installments)
- created_at, jalali_label (derived for display)
- tax_submission_id (FK, nullable for now, hook for سامانه مودیان later)

Sample loan, price history, lot, commission_payout: tables as described above.

### External integrations to plan for

| Concern | Pick | Backup |
|---|---|---|
| Hosting | Arvan Cloud (VPS + managed Postgres + S3) | ParsPack VPS, on-prem mini-PC in shop |
| Payment (SaaS mode) | IDPay or Zarinpal | NextPay |
| SMS (transactional) | Kavenegar template API | Melipayamak, SMS.ir |
| Calendar lib | date-fns-jalali | jalaali-js for backend |
| Persian text utilities | @persian-tools/persian-tools | n/a |
| Fonts | Vazirmatn (self-hosted woff2) | Sahel, Shabnam |
| RTL UI kit | shadcn/ui on Radix with dir=rtl | Mantine, Chakra |
| Receipt printing | node-thermal-printer with raster mode | direct ESC/POS via python-escpos sidecar |
| PDF (invoice copy) | Puppeteer + Vazirmatn ttf | pdfmake-rtl |
| Tax e-invoice submission | Stub now, plug into certified bridge later | n/a |

### Forbidden list (sanctions, do NOT use)

Vercel, Netlify, AWS, GCP paid, Azure, Stripe, PayPal, SendGrid, Mailgun, Twilio, Auth0 paid, Firebase paid, Apple Push, Apple App Store, OpenAI/Anthropic direct APIs from Iran IPs, GitHub Codespaces, GitHub Copilot.

### Final assumptions to confirm with my dad before code

1. Is the shop already enrolled in سامانه مودیان? If yes, we need the certification bridge from day one.
2. Single shop or multi-location? Affects stock-per-location modelling.
3. Single user or clerks + owner? Affects auth roles.
4. Does the shop use a card-POS terminal (Shaparak/Saman/Mellat)? Confirms we do NOT need a payment gateway for in-shop sales.
5. Existing thermal printer model? Pins down ESC/POS codepage and the rendering path.
6. Default cutting-waste preferences (straight vs diagonal, owner's house default)?
7. Installer/contractor list and their default commission rates?
8. Brand list (own factory plus resold brands) for seed data.

Once these are answered, the build can start with the data model in this document as the contract.
