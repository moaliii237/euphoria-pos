# CRM and Invoicing for Dad's Tile Shop: My Notes

These are my own notes before I start building. I am writing down what I want, what I think is good about the idea, where I think it is weak, and the decisions I have to make before I write any code.

Written 2026-06-18. This comes from a voice note I recorded about the digital pipeline I want, to replace the paper receipts in my father's tile and ceramics shop in Iran.

## What I want to build

- Replace paper receipts with a digital CRM and invoicing tool.
- Customer record: phone, first name, last name, delivery address, full purchase history.
- Line item: product name, brand, quantity in square meters, price per square meter, line total, discount amount, discount percentage.
- Multi-brand receipt: one invoice can carry products from the family factory AND third-party brands.
- Brand-level reporting: at month-end I want to see how much of each brand was sold.
- The same product name can exist under two different brands and must NOT collapse into one SKU.
- Three invoice states the shop sees today:
  1. Customer pays and walks out (sale).
  2. Customer takes a receipt and says "I might come back" (quote or hold).
  3. Customer buys, then cancels or returns (refund or cancellation).

## What I think is good about this

- **Customer-first from day one.** I want to build the customer record first (phone + history). I think this is the right backbone. Most shop owners build "invoice first" and bolt the customer on later, and then loyalty and history reporting is painful forever.
- **Multi-brand SKU model.** Same product name under a different brand is a different SKU. This is how tile is actually traded, so I want brand to be a first-class attribute. Then I can report by brand at month-end without extra work.
- **Per-line quantity in square meters.** Tile is sold by sqm in Iran (and everywhere). I want to hard-code sqm into the line model instead of a generic "quantity", because that prevents unit-of-measure bugs later.
- **Three-state invoice model.** This matches the real shop floor. Most off-the-shelf POS only gives you "completed sale". But holds and returns happen every day in tile retail, so I want them as real states.
- **Discount as both amount AND percentage.** I want to capture both, because that stops rounding fights at month-end.
- **Brand-level monthly reporting.** This is exactly the number a multi-brand reseller needs to decide which brands to keep stocking.

## Weak spots and gaps (in priority order)

### High priority, will break the shop if missing

1. **Payment tracking is missing in my first idea.** "Customer pays and buys" is one event, but the system needs to know cash, card, bank transfer, or mixed. It also needs to know if the customer paid in full, paid a deposit, or paid in installments. Tile for construction projects is often paid in parts over weeks.
2. **Inventory and stock levels are missing.** If I track sales without tracking stock I can't answer "do I have 30 sqm of this in the warehouse?". My dad gets that wrong today, so the system should fix it.
3. **No lot or batch tracking.** This is tile-specific and a must-have. Tile from two different production batches can have a visibly different color shade. If a customer orders 25 sqm now and 5 more next week, they must come from the same lot. So I need to record lot number per line and warn on a mismatch.
4. **Cutting waste percentage is missing.** When a customer needs to cover 25 sqm, the real order is 27 to 30 sqm because of cutting waste. The system should suggest a default (8 to 12 percent) and let the clerk override.
5. **VAT is missing.** Iranian Maliat bar arzesh afzoodeh is around 9 to 10 percent and must show on the receipt. A receipt without a VAT line is not legally valid for B2B customers.
6. **Jalali (Shamsi) calendar.** All dates in Iran are Jalali. The system must show Jalali by default. I will store ISO Gregorian internally for sanity and render Jalali.
7. **Persian (Farsi) RTL UI.** This is not optional. My dad and the clerks will not use English. So right-to-left layout, and Persian digits can be optional.
8. **Currency display.** Iran uses Rial officially but every shop and every customer talks in Toman (1 Toman = 10 Rial). So the display must default to Toman. I will store Rial as an integer internally to avoid float rounding.

### Medium priority, will frustrate the shop if missing

9. **Installer/contractor commission tracking.** A lot of tile is sold through a contractor or installer who brings the customer. The shop pays the contractor 3 to 10 percent. So I need an "introduced by" field on the customer or invoice, and a commission report.
10. **Supplier cost for resold brands.** When the shop resells a brand that is not ours, I need to record the supplier cost so I can compute margin. Otherwise the brand-sales report tells me revenue but not profit.
11. **Price list versioning.** Tile prices change every few weeks in Iran because of inflation. So I need price history per SKU, so old invoices stay correct. I must not destructively overwrite the price on the SKU.
12. **Customer credit limit and aged receivables.** Some customers buy on net-30. I need an aging report so my dad knows who owes money 60+ days.
13. **Accessory products with other units.** Glue is sold by bucket, spacers by bag, leveling clips by pack of 100. So the product model must support several units (sqm, piece, bag, kg, liter), not just sqm.
14. **The 3-state invoice model is too thin.** The real states are richer:
    - Draft (clerk is still building it)
    - Quote / Hold (printed, customer might come back, no stock reserved)
    - Confirmed and paid in full (sale)
    - Confirmed, deposit paid (sale, balance pending)
    - Delivered (out of warehouse)
    - Returned (full return after delivery)
    - Cancelled (voided before delivery, stock returns)
    - Voided (admin correction)
    Returns and cancellations are NOT the same. A cancellation reverses stock before it left. A return reverses stock after it left and may need re-inspection. The money impact and the inventory impact are different. My dad will hit this in the first month.

### Lower priority, nice to have but not blocking

15. **SMS receipt to customer.** Iran shops commonly text the receipt total + summary via Kavenegar or Melipayamak. Cheap, and customers expect it.
16. **Receipt printing format.** Thermal 80mm, A5 inkjet, A4 laser. My dad's existing printer decides this.
17. **Multi-user and roles.** If several clerks use it, I need user accounts and "owner sees everything" vs "clerk sees only own sales".
18. **Backup and offline mode.** If the shop loses internet, can the clerk still write an invoice and sync it later? If the local DB crashes, where is the backup?
19. **Multi-location.** If my dad gets more than one shop, stock per shop matters.
20. **Reporting beyond brand sales.** Top customers, best-selling SKU, slow-moving SKU, daily/weekly/monthly revenue, gross margin, end-of-day cash close.

## Tile-industry musts I did not think of at first

These are industry standard and my dad will hit them within weeks if they are missing:

- **Lot/batch number on each line.** Tile producers print a lot number on every box. I need to record the lot, show a warning when a customer's repeat order falls on a different lot, and let the warehouse reserve specific lots.
- **Cutting allowance suggestion.** 8 to 12 percent default added on top of the customer's measured area. Configurable.
- **Caliber and shade attributes.** Real tile has a caliber (size class within a "12x24 cm" nominal) and a shade variation rating (V1, V2, V3, V4). Pro customers care.
- **Box and pallet rounding.** Tile ships in boxes of typically 1.0 to 1.5 sqm. I can't sell 23.4 sqm if the box is 1.4 sqm. The system should round up to the next box and tell the clerk.
- **Floor vs wall flag** per SKU (so wall tile is not sold as floor tile by mistake).
- **Frost-resistant flag** for outdoor projects.
- **Slip rating** R9 to R13 for floor tile.

## Iran-specific constraints that drive the architecture

- **Sanctions blockers.** No Vercel, no AWS billing, no Stripe, no SendGrid, no Auth0 paid tier (the free tier still works via region), no Apple Push, limited Firebase. This shrinks the choices for any cloud-hosted version.
- **Hosting options inside Iran.** Arvan Cloud (arvancloud.ir), ParsPack (parspack.com), IranServer (iranserver.com), Server.ir. These all accept Iranian payment cards and host inside Iran. I pick one of these if I go cloud.
- **Payment gateway for the SHOP itself (if I go SaaS).** Zarinpal, IDPay, NextPay accept Iranian cards. Stripe and PayPal are not available.
- **SMS gateways.** Kavenegar (kavenegar.com) and Melipayamak (melipayamak.com) are the standard. Both have REST APIs.
- **Date library.** moment-jalaali or jalaali-js (date-fns-jalali for newer stacks). Native JS Date with the Persian Intl locale also works for read-only display.
- **Persian UI fonts.** IRANSans, Vazir, Yekan, Shabnam. Free, embedded in the app.
- **Receipt printer drivers.** ESC/POS is the standard for thermal. Almost every Iranian thermal printer (Oscar, Bixolon, Star, Epson) speaks ESC/POS. Library: `node-thermal-printer` for Node or `python-escpos` for Python.

## Architecture options to weigh

Three deployment shapes, each with a tradeoff:

| Shape | Best when | Bad when |
|---|---|---|
| **Local Windows desktop app** (Electron or Tauri) | Shop has 1 PC, internet is unreliable, dad wants "I own the data" feeling | Multi-PC sync is painful, backup is my problem |
| **Web app self-hosted in Iran** (Next.js + Postgres on Arvan or ParsPack) | Shop has stable LAN, multiple PCs/users, owner wants reports from home | Internet outage = no shop operation |
| **Hybrid PWA with local SQLite + sync** | Best of both, works offline, syncs when online | Hardest to build |

I still need to settle this. See the open questions below.

## Existing Iranian tools (so I know what I am competing against)

Headline list:

- Hesabfa (hesabfa.com), popular online accounting + invoicing, has Jalali, RTL, VAT, multi-product.
- Sepidar System (sepidarsystem.com), desktop accounting + invoicing, very common in Iran retail.
- Holoo (holoosoft.com), older desktop "Hesabdar Holoo", widely used in shops.
- Pishgaman, Rayvarz, Nikoocomp, Yektanet, mid-market ERP/accounting.
- Pishto, Foroush, Niknet POS, newer POS specialists.

If one of these already does my exact needs (multi-brand, sqm, lot/batch, 3-state invoice), buying is faster than building. So the build-vs-buy call depends on what I find here.

## Existing global tile/flooring tools

I want to look at QFloors, Floorzap, RFMS, FlooringSoft, Lightspeed for Retail, Cin7, ERPNext flooring module, Odoo POS. None of these work in Iran out of the box, but their feature lists tell me which tile-industry musts my build cannot miss.

## Open questions I have to answer to unblock the build

These are the decisions that change the architecture. I answer them when I can and the plan firms up.

1. **Business shape.** Memory says "factory". This CRM is shop/distributor. Is dad's business (a) a factory with a retail showroom on the same site, (b) a standalone shop reselling our factory + other brands, or (c) a distributor that wholesales to retail shops?
2. **UI language.** Persian (Farsi) RTL only? Or Persian + English bilingual (for export receipts)?
3. **Date display.** Jalali only, or Jalali + Gregorian dual?
4. **Currency display.** Toman or Rial?
5. **Deployment.** Windows desktop on the shop PC, web app in a browser, or hybrid PWA that works offline?
6. **Single shop or multi-shop?**
7. **Internet at the shop.** Stable LAN? Fiber? Mobile-only? This decides whether offline-first is mandatory.
8. **How many users.** Just dad? One clerk? Multiple clerks across shifts?
9. **Receipt printer.** Thermal 80mm, A5 inkjet, A4 laser? What model exists today?
10. **SMS to customer.** Yes/no. If yes, I wire Kavenegar.
11. **Inventory tracking.** Track stock levels (I recommend yes), or skip stock and just track sales?
12. **Payment tracking depth.** Track cash/card/transfer split + installments, or simpler "paid in full y/n"?
13. **Lot/batch tracking.** Yes/no. If yes, every line records the lot number.
14. **Cutting waste default.** 8 percent, 10 percent, or 12 percent default?
15. **VAT.** Yes (I recommend, for legal validity) at the current Iranian rate, or skip and only handle as informal cash sale?
16. **Installer commission.** Track yes/no.
17. **Supplier cost / margin.** Track yes/no.
18. **Budget for the build.** Self-built free? Buy an existing tool licence? Mixed?

## Phased plan (depends on my answers above)

If I build (not buy):

- **Phase 0 (this week):** Lock the 18 open questions above. Settle build vs buy.
- **Phase 1 MVP (4 to 6 weeks):** Customer + Product + Brand + Invoice (3 states only: paid / hold / cancelled-returned). Sqm, discounts, VAT, brand reports. Persian RTL UI. Jalali dates. Local Windows or self-hosted web. One user. Thermal printer support. SQLite or Postgres.
- **Phase 2 (4 weeks):** Inventory + stock levels. Lot/batch tracking. Cutting waste suggestion. Multi-payment-method per invoice. Installer commission. Supplier cost capture.
- **Phase 3 (4 weeks):** Multi-user with roles. Aged receivables. Price list versioning. SMS receipts. Dashboard with daily/weekly/monthly KPIs. Offline-first if web.
- **Phase 4:** Multi-location, advanced reporting, accounting export, optional cloud sync.

Total to a usable system replacing paper: 4 to 6 weeks. Total to everything I asked for plus the missing pieces: 12 to 18 weeks.

## Where this plan is weak (my own self-critique)

- **No interview with my dad yet.** Every decision above is based on my own description. A 30-minute interview with my dad (in Persian) would surface 20 more requirements I can't see from outside.
- **No interview with a clerk.** Clerks know the shop friction that the owner does not see.
- **No look at the actual paper receipts.** A photo of a current paper receipt would show me the columns and patterns my dad treats as standard.
- **Build vs buy not decided yet.** If Hesabfa or Sepidar can do 80 percent of this for a cheap monthly licence, building from zero is not smart.
- **Iran payments and banking is not addressed.** If my dad takes card via a POS terminal, that terminal already prints its own receipt; my CRM only records the transaction.
- **No plan yet for offline reconciliation conflicts** if I go PWA-with-sync.
- **No estimate of how many SKUs my dad carries.** If 50, the catalog is hand-typed. If 5,000, I need bulk import from Excel.
- **No check yet on how Italian + Iranian brand names are handled in Persian** (transliteration, dual-language search).

## Next steps

1. I answer the 18 open questions (top 8 first).
2. I research the Iranian POS landscape, global tile CRM, Iran constraints, and the tech stack.
3. I fold this discussion + that research + my answers into a phased build plan in PLAN.md.
4. If the plan looks good, I build Phase 1 MVP.
