# Global Tile and Flooring CRM/POS Landscape (Feature Reference)

Purpose. I went through the best tile and flooring CRM/POS systems in the world to collect their feature sets, so my home-built shop tool does not miss any tile-industry must-have. None of these will run in Iran anyway (sanctions, payment rails, hosting), so this is a feature copybook, not a buying guide.

## Summary

- Lot/batch tracking is the number one must-have for tile. Every serious flooring tool (QFloors, RFMS, Comp-U-Floor, Cin7, Klipboard, ECI Spruce, Odoo, ERPNext) treats batch/dye-lot as a first-class field. I should build it in from day one, not bolt it on as a tag.
- Sell-by-sqm with auto-conversion to box and piece is everywhere. The shop quotes in sqm, picks in boxes, and settles half-boxes (leftover pieces) at year-end. Pxier, MDIT, Cin7, and Lightspeed all support multi-unit conversion per SKU.
- When a customer comes back, the system must warn that the batch in stock is different from the batch they bought before. This is the one feature that separates flooring tools from a generic POS, and it is the one my customers will judge the shop on.
- Project quoting (multi-room takeoff, waste %, accessories like glue, spacers, grout, and leveling clips auto-attached to the tile SKU) is what RFMS Measure, MeasureSquare, Comp-U-Floor, and Houzz Pro win deals with. My tool needs at least: a quote header, several rooms/areas, sqm per area, waste % per area, and auto-suggested accessories.
- Installer/contractor commission and payout tracking is a standard module in QFloors, Floorzap, Comp-U-Floor, RFMS, and HomeArize. If the shop ever pays installers, this is in scope. If not, I leave a hook for it.
- Showroom sample loan tracking (who borrowed which sample, when it is due back) is a niche feature, but it helps close sales, and Klipboard, Inter-Source, Comp-U-Floor, and QFloors all call it out. Cheap to build, big win for customer service.
- The reports an owner expects: sales by SKU, brand, vendor, and salesperson; aged AR; dead stock by months on hand; top customers; gross margin by job; installer payout reconciliation. Skip these and the owner keeps using Excel.

## Tile-Industry Must-Have Features (the 80% baseline)

Every product below supports most of these. Anything I build has to check all of them.

- Multi-unit SKU. Sell by sqm, box, piece, or pallet. Auto-conversion between units (a box covers X sqm, contains Y pieces).
- Lot/batch tracking. A separate identifier under the SKU so the shop can ship the customer "more of the same".
- Customer master with purchase history. So a returning buyer can be matched to the exact SKU, batch, and quantity they bought last time.
- Quotes that convert to invoices. Quote stays open for N days, customer comes back, one click turns it into a sale.
- Multi-location/multi-warehouse inventory. Showroom stock vs warehouse stock vs in-transit. Tile is bulky and rarely all in one place.
- Purchase orders to suppliers, with receiving against PO. Receive partial PO, mark damaged, attach lot/batch on receipt.
- Customer-specific pricing and pricing tiers. Walk-in retail price, installer trade price, contractor wholesale price. Standard in DDI Inform, Spruce, Counterpoint, Epicor BisTrack.
- Accounts receivable. Statements, aged AR, partial payments, deposits against open quotes. Cash flow is the #1 SMB failure mode.
- Barcode receiving and picking. Tile arrives by box, gets scanned in, scanned out at the counter.
- Returns and damaged-goods workflow. Customer returns 1 box, partial credit, broken-in-transit auto-credit.
- Salesperson assignment and commission. Every line item knows who closed it.
- Multi-brand / multi-vendor product catalog. The shop sells its own factory tile plus third-party brands (glue, grout, spacers). Each has its own vendor, lead time, and margin.
- Reorder point per SKU per location. Auto-suggest PO based on rolling sales.
- Cash drawer / POS layer. Walk-up retail sales without going through a quote/job.
- Sales tax / VAT calculation per line. Iran VAT is 10%; needs to be a per-line override capable field.
- Quote/invoice PDF and email/SMS to customer. Standard in Floorzap, QFloors, Pxier, MDIT.
- Photos on the product card. Every tile needs a thumbnail. Sales staff and customers both want visual selection.
- Search by attribute. Color, size (15x15, 10x40, hex), finish, vendor, in-stock-now.
- User roles. Owner sees margins and AR, salesperson sees stock and price, warehouse sees only picking.
- Audit trail. Who changed which price, who voided which invoice.

## Differentiated Features (the 20% that wins)

These are what serious flooring ERPs charge a premium for. My tool should try to match them so it beats a generic POS like Square or Shopify.

- Dye-lot mismatch warning on customer return. When a customer comes back asking for "more of what I bought last year", the system pulls the original batch number off the old invoice, checks current stock for that batch, and warns the salesperson if only a different batch is available. Source: what the industry agrees on (the Cin7 Tilemaze case, Comp-U-Floor, Klipboard, Mann Tile). Almost nobody does this end to end; even the flooring ERPs only show batches that are in stock. This is the single most valuable feature I can build.
- Lot reservation against open quote. When a customer signs off on a 200 sqm quote for batch #A47, those 200 sqm are reserved out of inventory until the quote expires or converts. Stops two salespeople selling the same batch. Done by RFMS, QFloors, Comp-U-Floor.
- Multi-room project takeoff with per-room waste %. Quote header has N rooms, each with sqm and a waste percentage (5% for straight lay, 15% for diagonal, 25% for hex/picket), and the system auto-rounds up to whole boxes. RFMS Measure, MeasureSquare, Comp-U-Floor, Houzz Pro, HomeArize, ScopeTakeoff all do this. The cutting-waste auto-suggest is the killer detail: the user enters sqm of floor, the system tells them how many boxes to actually order.
- Auto-attached ancillaries (BOM-light). When you put 50 sqm of tile on a quote, the system suggests the matching grout color, the right amount of glue (kg per sqm by tile size), the spacer width, and leveling clips. ERPNext and Odoo can do this with bills of material; flooring-specific tools like QFloors and Comp-U-Floor have it as "linked products".
- Showroom sample loan tracking. Customer borrows 3 tile samples from the showroom, system logs which samples, expected return date, and SMS reminder. Klipboard, Inter-Source, Comp-U-Floor.
- Installer payout reconciliation. The shop pays installers per sqm installed. Each completed job auto-generates a payable to the installer. RFMS, QFloors, Floorzap, HomeArize, Comp-U-Floor.
- Margin/job costing on the same screen as the invoice. The salesperson sees the gross margin live as they edit the quote. QFloors brags about this, RFMS does it too. Prevents below-cost discounting.
- FCB2B-style supplier catalog feed. US tools pull live pricing and stock from manufacturers like Shaw and Mohawk. The Iran equivalent: an integration spec for the shop's own factory system + an Excel/CSV import for third-party vendors.
- Special order vs. stock order distinction. Some tile is special-order (drop ship from factory), some is stock-and-sell. Spruce and Epicor BisTrack track these differently in the open-order book.
- Customer portal with statements and online payment. Cyncly RFMS, HomeArize, Floorzap, Houzz Pro. Something for later, not for the MVP.

## Per-Product Deep Dive

### QFloors

- URL: https://www.qfloors.com/
- Vendor: QFloors (Salt Lake City, US). On-prem desktop + browser cloud (QPro POS+).
- Price: $89/user/month starting (QFloors core). QPro POS+ for small dealers as low as $50/month. $1,500 setup waived currently. (Capterra, QFloors site.)
- Tile/flooring features:
  - Dye-lot tracking on receiving, PO, sales, work order. Called out on residential, builder, and multi-family pages.
  - Job costing on the same screen as the sales invoice. Live gross margin.
  - Commission, contract labor, sales tax reporting baked in.
  - B2B vendor catalog ingest (FCB2B). Vendor invoices, PO sync.
  - GL, AP, AR, checkbook. Full accounting.
  - Lead/CRM with "ups" system for assigning walk-ins to sales reps.
  - Product sample request tracking.
- Sanctions: not available in Iran.
- API: limited public API; integrations via FCB2B and QuickBooks-style hooks.
- Reputation: #1 recommended on r/Flooring threads. "Streamlining everything is incredibly important and you should use QFloors."
- Verdict for what to copy: live margin display on the invoice, the dye-lot field as a first-class column on every transaction, ups/lead assignment for walk-ins, commission reporting.

### RFMS (now Cyncly RFMS Core)

- URL: https://www.rfms.com/ and https://www.cyncly.com/products/rfms-core
- Vendor: RFMS / Cyncly. Cloud-hosted on Microsoft SQL.
- Price: not public. TrustRadius and partner channels indicate $250 to $500+/user/month range, plus implementation in the $10K to $50K range.
- Tile/flooring features:
  - "Color crossover" matching (cross-vendor equivalence) and batch process tracking.
  - Measure Mobile, the industry-standard takeoff/estimating add-on. Room-by-room sqm with waste rules.
  - Order entry from quote through invoice with deposits, special orders, holds.
  - Private-labeled tile products supported in the product master.
  - Multi-entity AR/AP, project accounting, revenue recognition.
  - Mobile apps for iOS/Android.
  - fcB2B integration.
- Sanctions: not available in Iran.
- API: REST API for partners. Mature integration partner ecosystem (Broadlume, MeasureSquare, Creating Your Space).
- Reputation: gold-standard for mid-to-large dealers. Reddit feedback notes it is powerful but expensive and complex to roll out.
- Verdict for what to copy: project takeoff with room-by-room sqm and per-room waste %, color crossover (so customer can find an equivalent tile if their original is discontinued), special-order workflow.

### Floorzap

- URL: https://www.floorzap.com/
- Vendor: Floorzap, Austin TX. 100% cloud.
- Price: published. Tier ladder $429, $649, $899, $1,299, $1,999/mo plus $999 to $1,999 setup. Lower-tier mentioned: $79/user/mo.
- Tile/flooring features:
  - Customer + lead management, quotes/invoices by email and SMS.
  - Inventory management with real-time stock.
  - Installer portal and contractor scheduling.
  - 2-way texting with customers.
  - Showroom QR codes (scan tile in the showroom to view product info).
  - QuickBooks integration.
  - Integrated payments (in-app credit card, ACH).
  - Multi-location and user roles.
- Sanctions: not available in Iran.
- API: limited; QuickBooks and FCB2B.
- Reputation: positioned as mid-market alternative to QFloors and RFMS. Cleaner UX, less depth.
- Verdict for what to copy: SMS-the-quote, QR code on each showroom tile linked to its product page, simple installer portal.

### Comp-U-Floor (Aya Associates)

- URL: https://comp-u-floor.com/
- Vendor: Aya Associates, Maitland FL. Since 1978. Windows/.NET + cloud-hosted option (compufloor.com SaaS).
- Price: not public; ~$150-$300/user/mo range per partner quotes.
- Tile/flooring features:
  - Tracks tile by box, pallet, and square foot.
  - Tracks dye lots and shade variations explicitly.
  - Handles partial boxes (key for tile, where the half-box gets left on the shelf).
  - Multi-warehouse, multi-store.
  - Auto-receive with barcode scanning.
  - Quote -> sales order -> PO -> invoice integrated. Quotes for samples and consignment included.
  - Job cost, profitability reports, installer commissions.
  - Daily sales log, sales commissions report, ordering tools, audit trails.
  - Mobile shop-at-home app for closing sales at the customer's home.
- Sanctions: not available in Iran.
- API: yes, integrates with MeasureSquare and Xero.
- Reputation: oldest flooring-specific ERP. Strong in tile import/distribution. ~500 locations, ~2,000 users.
- Verdict for what to copy: partial-box handling, sample-and-consignment workflow as separate transaction types, shop-at-home/mobile sales close.

### Cin7 Core (generalist with strong tile case study)

- URL: https://www.cin7.com/
- Vendor: Cin7, NZ/US. Cloud SaaS.
- Price: Core from $325/month, Omni custom (commonly $500-$1500/month).
- Tile/flooring features:
  - Batch tracking is first-class. Used by Tilemaze (UK ceramic/porcelain retailer with 2 outlets) to manage pallet-level batches; the case study explicitly notes Brenda Foster uses Cin7 to keep customers on the same batch.
  - Landed cost (import duty, shipping per batch) baked into per-unit COGS.
  - Multi-warehouse, multi-location.
  - 700+ app integrations.
  - B2B portal, accounting (QuickBooks/Xero) connectors.
- Sanctions: not available in Iran.
- API: rich public REST API.
- Reputation: best generalist with proven tile retail case study.
- Verdict for what to copy: batch-as-attribute pattern, landed-cost-per-batch, multi-warehouse transfer.

### Klipboard ERP One (purpose-built for tile merchants)

- URL: https://www.klipboard.com/sectors/wholesale-distribution/tile-merchant
- Vendor: Klipboard (UK). Cloud.
- Price: not public.
- Tile/flooring features (this is the most tile-specific marketing page in the survey):
  - Project-based allocation. Allocate batches to specific customers and room plans.
  - Batch & pattern ID tracking. Colour and texture consistency across sets.
  - Showroom sample management. Track loans, usage, returns.
  - Returns & breakage handling. Auto-credit and intelligent restocking.
  - Room-by-room allocation.
  - Mobile job sync.
- Sanctions: not available in Iran.
- API: yes for partners.
- Reputation: niche, small but very tile-savvy.
- Verdict for what to copy: basically the whole tile feature list above. This is the closest match to my father's shop, so I should copy the feature names straight into the spec.

### Pxier Tiles & Flooring POS

- URL: https://www.pxier.com/en/best-pos-software-for-tiles-and-flooring-store
- Vendor: Pxier (Canada). Cloud.
- Price: subscription, not publicly priced; small-shop friendly.
- Tile/flooring features:
  - Sell-by-sqft or sell-by-box or sell-by-piece on the same SKU.
  - Multi-unit conversion built in.
  - Customer and quote workflow from the sales screen.
  - Vendor/PO management.
  - Reorder suggestions based on sales and current stock.
  - Monthly customer statements.
- Sanctions: not available in Iran.
- API: minimal.
- Reputation: low profile, clearly built for small tile shops.
- Verdict for what to copy: the simple sqm/box/piece toggle on the line item is the cleanest UX I can clone. Also the statement-of-account workflow.

### MDIT Tiles Inventory

- URL: https://www.microdreamit.com/softwares/tiles-store-management-software
- Vendor: MicroDream IT (India). Cloud.
- Price: very low (India-priced).
- Tile/flooring features:
  - Unit conversion (sqft <-> box <-> piece) as a core feature.
  - Multi-warehouse with codes/names.
  - Customer ledger with payment status.
  - Sales, purchase, expense, customer reports.
- Sanctions: not Iran-targeted but no Iran block either (it is India, likely usable but very generic).
- API: not advertised.
- Reputation: very small. Confirms the unit-conversion pattern is industry-standard even at the bottom of the market.
- Verdict for what to copy: the customer-ledger view (every customer has a running balance, last purchase, total spent).

### Acumatica Construction Edition

- URL: https://www.acumatica.com/erp-software/construction-edition/
- Vendor: Acumatica. Cloud, resource-based pricing.
- Price: ~$1,800-$2,900/month + $50K-$200K implementation. 3-year TCO at 100 users $218K-$451K.
- Tile/flooring features (not tile-specific but used by building-materials dealers):
  - Project accounting, AIA billing, job cost in real time.
  - Lot/serial inventory at the platform level.
  - Customer-specific price lists, contractor pricing.
  - Mobile field app.
  - CRM and Field Service built in.
- Sanctions: not available in Iran.
- API: full REST API. xRP framework for custom modules.
- Reputation: r/Flooring frequently recommends Acumatica Small Business + Construction for flooring divisions inside larger contractors.
- Verdict for what to copy: project accounting structure (Project -> Tasks -> Cost Codes -> Transactions). Useful mental model for the data layer.

### Epicor BisTrack

- URL: https://www.epicor.com/en-us/industry-productivity/distribution/
- Vendor: Epicor. Cloud or on-prem.
- Price: ~$200-$500/user/month + implementation.
- Tile/flooring features (LBM-grade, tile-adjacent):
  - Pricing flexibility per contractor account.
  - Specialized inventory optimization for building materials (lumber-shaped products, dimensional units).
  - Delivery dispatch.
  - Pick paths customized by warehouse layout.
  - Customer pricing matrices.
- Sanctions: not available in Iran.
- API: yes.
- Reputation: gold standard for LBM (lumber and building materials). Used by Pro Dealers.
- Verdict for what to copy: contractor-account pricing matrices and delivery dispatch (useful if the shop also delivers tile and glue to job sites).

### ECI Spruce

- URL: https://www.ecisolutions.com/products/building-materials-software
- Vendor: ECI Software Solutions. Cloud.
- Price: not public; mid-market.
- Tile/flooring features:
  - All-in-one POS, inventory, purchasing, accounting, analytics, ecommerce.
  - Customer-pricing-aware counter POS.
  - Special-order workflow as a first-class transaction type.
  - Spruce eCommerce with PIM, abandoned-cart, blog, loyalty, segmentation.
  - Spruce Analytics (sales, margin, AR in one place).
  - AI agent monitors online orders.
- Sanctions: not available in Iran.
- API: integration partners.
- Reputation: solid for independent LBM dealers. "RockSolid MAX" is the little brother for tiny shops.
- Verdict for what to copy: special-order as a distinct entity. PIM concept (product info management) separated from inventory.

### DDI System Inform ERP

- URL: https://www.ddisys.com/ (under Advantive)
- Vendor: Advantive/DDI System. Cloud or on-prem.
- Price: starts $10,000 (one-time) per Capterra listing; typically much higher in practice.
- Tile/flooring features (wholesale distribution focus):
  - Customer-specific pricing matrices, granular by customer + product + quantity.
  - Sporadic-demand / projected-PO forecasting (very relevant for tile that sits dormant then a contractor buys 500 sqm).
  - eCommerce with customer-specific pricing exposed.
  - Pick-path customization, paperless picking.
- Sanctions: not available in Iran.
- API: yes.
- Reputation: solid in HVAC, plumbing, electrical distribution. Less penetration in tile-only.
- Verdict for what to copy: sporadic-demand forecasting concept (dead stock detection), projected PO suggestion logic.

### Lightspeed Retail (X-Series / R-Series)

- URL: https://www.lightspeedhq.com/pos/retail/flooring-store-pos-system
- Vendor: Lightspeed Commerce.
- Price: ~$89-$369/month/location (Lean, Standard, Advanced). Hardware extra.
- Tile/flooring features:
  - Multi-location inventory with transfers.
  - Service orders for project workflow.
  - Built-in analytics, automated PO.
  - 8M+ preloaded catalog (mostly retail, not tile-specific).
  - Mobile scanner.
  - Has a dedicated "flooring store" marketing page but the feature set is generic retail with workflow tweaks (no native lot/batch).
- Sanctions: not available in Iran.
- API: rich REST API.
- Reputation: strong for general high-SKU retail. Light for flooring-specific needs.
- Verdict for what to copy: service-order entity layered on top of basic POS. Multi-location stock transfer UI.

### Square for Retail

- URL: https://squareup.com/us/en/point-of-sale/retail
- Vendor: Block (Square).
- Price: Free plan, Plus $89/month/location, Premium custom.
- Tile/flooring features: none specific. Square is the baseline POS that small shops outgrow when they need batch tracking. Plus tier adds advanced inventory (PO, vendor management, COGS) but no lot/batch.
- Sanctions: not available in Iran.
- API: yes.
- Reputation: ubiquitous, easy. Not appropriate for tile beyond walk-in cash sales.
- Verdict for what to copy: nothing tile-specific. It just confirms a plain retail POS does not solve the tile problem, which is the reason I decided to build.

### ERPNext (open source)

- URL: https://erpnext.com/
- Vendor: Frappe Technologies (India). Open source under GPLv3. Cloud or self-host.
- Price: free self-hosted; cloud $10/user/mo starting.
- Tile/flooring features:
  - Batch and serial number tracking built in (Serial and Batch Bundle in v15+).
  - Multi-warehouse, multi-UOM (units of measure) per item.
  - POS module.
  - Customer/vendor master, AR/AP, invoicing, statements.
  - Sales/purchase, cycle count, stock reconciliation.
  - Project module with tasks.
  - Bill of Materials (use to auto-attach grout/glue/spacer to a tile).
  - Customer-specific price lists and pricing rules.
  - Reporting framework: build any report on any DocType.
- Sanctions: open source code is not sanctioned; Frappe cloud likely blocks Iran but self-host is fully usable.
- API: full REST + Python framework.
- Reputation: solid for SMB ERP, weaker UX than commercial tools but extensible.
- Verdict for what to copy: this is the best reference architecture for my tool. Use ERPNext's data model (Item, Batch, Stock Ledger Entry, Sales Invoice, Customer, Pricing Rule) as the starting point for my schema. Even building from scratch, I should model the entities the same way.

### Odoo POS

- URL: https://www.odoo.com/page/point-of-sale
- Vendor: Odoo SA (Belgium). Open source CE + paid Enterprise. Cloud or self-host.
- Price: free CE; Enterprise from ~$25/user/mo.
- Tile/flooring features:
  - Lots and serial numbers as a built-in product tracking option (Inventory app -> Configuration -> Traceability).
  - POS Lot Selection module for picking a lot at checkout.
  - Lot-based costing (Odoo 19) lets the system charge the exact cost of the lot sold, not a moving average. Important for tile because imported batches have different landed costs.
  - Multi-warehouse, multi-UoM per product.
  - CRM, Sales, Purchase, Accounting modules.
  - Studio for custom fields without code.
- Sanctions: open source is fine; Odoo SA cloud likely blocks Iran.
- API: full XML-RPC and REST.
- Reputation: very strong open-source alternative. Some tile shops outside the US run on Odoo.
- Verdict for what to copy: lot-based costing model. Lot selection at POS UX. Multi-UoM pattern (per-product, with conversion factors).

### Sage 100 Contractor

- URL: https://www.sage.com/en-us/products/sage-100-contractor/
- Vendor: Sage. On-prem.
- Price: $115-$200/user/mo.
- Tile/flooring features: contractor-focused, weak retail/tile fit. Strong job costing, AIA billing.
- Sanctions: not available in Iran.
- Verdict for what to copy: nothing tile-specific. Reference for job-cost accounting structure only.

### Houzz Pro

- URL: https://pro.houzz.com/for-pros/software-flooring-contractor-crm
- Vendor: Houzz.
- Price: ~$85-$399/month tiers.
- Tile/flooring features:
  - CRM with lead tracking from web, phone, home shows.
  - AI-powered takeoff (read floor plans, output sqm, length, count).
  - Quoting and online payments.
  - Quick-reply templates.
- Sanctions: not available in Iran.
- Verdict for what to copy: AI floor-plan-to-takeoff is futuristic. Quick-reply SMS templates are not.

### HomeArize

- URL: https://www.homearize.com/
- Vendor: HomeArize.
- Price: free tier published.
- Tile/flooring features:
  - Dye lot and roll tracking in inventory module.
  - Commission splits between lead source and closer.
  - FCB2B catalog integration.
  - Customer portal with online ACH payment.
  - QuickBooks, Xero, MeasureSquare, Stripe, MailChimp integrations.
- Sanctions: not available in Iran.
- Verdict for what to copy: commission split (multi-party) on a single sale. Customer portal with statements.

### POS Highway / NCR Counterpoint for Flooring & Stone

- URL: https://www.poshighway.com/industries/flooring-and-stone-pos-system
- Vendor: POS Highway implementing NCR Counterpoint.
- Price: not public; mid-market.
- Tile/flooring features:
  - Retail + wholesale tiers in one system.
  - Contractor pricing.
  - B2B account management.
  - Slab / stone tracking (relevant for natural stone, conceptually similar to dye lots).
- Sanctions: not available in Iran.
- Verdict for what to copy: contractor account vs walk-in customer distinction baked into the customer master.

## Reporting Suite (what every shop owner expects)

Every product surveyed ships some combination of these. The home tool should plan for all of them in P1.

### Daily

```
+---------------------------+
| Daily Sales (today)       |
|   Cash:           X IRR   |
|   Card:           X IRR   |
|   Credit (AR):    X IRR   |
|   Total:          X IRR   |
+---------------------------+
| Top SKUs today            |
|  1. 15x15 hex green  4 m2 |
|  2. Adhesive 25kg    8 bg |
|  3. Spacer 2mm     200 pc |
+---------------------------+
| AR collected today        |
| New AR opened today       |
+---------------------------+
```

### Inventory

```
+----------------------------------------+
| Stock on hand by SKU + batch           |
|  SKU         Batch      Qty    Unit    |
|  10x40-CHA   A-0625     127.4  sqm     |
|  10x40-CHA   B-0925      48.0  sqm     |
|  10x40-CHA   A-1125     320.0  sqm     |
+----------------------------------------+
| Dead stock report                      |
|   Items not sold in last 180 days      |
|   Sorted by value tied up              |
+----------------------------------------+
| Reorder suggestions                    |
|   SKU below reorder point              |
|   Suggested PO qty                     |
+----------------------------------------+
```

### Sales

```
+---------------------------------------------+
| Sales by SKU       (period selector)        |
| Sales by Brand                              |
| Sales by Vendor                             |
| Sales by Salesperson                        |
| Sales by Customer (top 20)                  |
| Sales by Category (tile / glue / grout)     |
+---------------------------------------------+
| Margin by SKU                               |
| Margin by Job (project quote)               |
+---------------------------------------------+
```

### AR / cash

```
+--------------------------------------+
| Aged AR (0-30, 31-60, 61-90, 90+)    |
| Customer statements (one per month)  |
| Open quotes (still convertible)      |
| Deposits held against quotes         |
+--------------------------------------+
```

### Installer / labor

```
+---------------------------------------+
| Installer payout this month           |
|   Per installer                       |
|   Per job                             |
|   Disputed lines                      |
+---------------------------------------+
| Commission to salespeople             |
+---------------------------------------+
```

### Customer history (the key tile-specific view)

```
+-----------------------------------------------------------+
| Customer: Mr Karimi  (id 1042)                            |
| Prior purchases:                                          |
|   2025-03-12  10x40-CHA  Batch A-0325  45 sqm  Sold       |
|   2025-08-04  15x15-HEX  Batch H-0825  12 sqm  Sold       |
| Open quotes: 1   Open AR: 0                               |
| ---------------------------------------------------------- |
| Customer is back today asking for more 10x40-CHA           |
| Current stock for original Batch A-0325: 0 sqm  *WARN*     |
| Available batches: A-1125 (320 sqm), B-0925 (48 sqm)       |
| -> Manager approval required to sell different batch.      |
+-----------------------------------------------------------+
```

## Required feature list for my MVP, P1, P2

### MVP (must ship to replace whatever they use today)

1. Product master with: SKU, name, brand/vendor, category, photo, size, finish, primary UoM (sqm), pack-size in pieces, pieces per box, sqm per box, retail price per sqm, trade price per sqm.
2. Batch as a first-class entity under product. Fields: batch number, production date, received date, landed cost per sqm, qty on hand per warehouse.
3. Customer master with: name, phone, address, type (retail / installer / contractor), purchase history.
4. Quote with: customer, multiple line items, each line picks SKU + batch + qty (in sqm or boxes or pieces, with auto-conversion), waste % per line, deposit field, expiry date.
5. Convert quote -> sale (invoice). Decrement stock from the selected batch.
6. Cash + AR POS layer. Take partial payment, leave a balance.
7. Purchase order to supplier. Receive with batch number capture.
8. Multi-warehouse (at least showroom vs storeroom).
9. Salesperson on every line.
10. Sales tax (VAT) per line.
11. Quote / invoice PDF, printable in Farsi.
12. Daily sales report, stock on hand by batch, aged AR.
13. Audit trail of price changes and voids.

### P1 (the tile-industry differentiators, ship within 3 months of MVP)

1. Dye-lot mismatch warning on customer return. When a customer is selected on a new quote and they have prior purchases of the same SKU, fetch the original batch from the prior invoice, check current stock for that batch, and if it is not available or different, show a red banner with the original batch number and request manager approval before continuing.
2. Lot reservation against open quote. Deducting from "available" stock without yet committing.
3. Multi-room project takeoff. Quote has rooms (room name, sqm, waste %), system auto-rolls up to whole boxes.
4. Auto-attached ancillaries. SKU has linked-products (glue, grout, spacer, leveling clip) with formulas (e.g. 5 kg glue per sqm of 10x40 tile). When the tile line is added, the ancillaries are suggested with computed quantities.
5. Showroom sample loan tracking. New transaction type "sample loan" with customer, sample SKUs, due date, SMS reminder, return-or-charge workflow.
6. Installer commission ledger. Job -> installer -> sqm installed -> rate -> payable.
7. Customer statement (monthly PDF, emailable or SMS-able).
8. Reports: sales by SKU, brand, vendor, salesperson; margin by job; dead stock by months on hand; top 20 customers.
9. Returns and damaged-in-transit workflow.
10. Special-order line type (item is on the quote but ordered to factory, not from stock).

### P2 (nice-to-have, scales the business)

1. Customer portal (view statements, pay online once Iran-side payment is sorted).
2. Mobile app for the warehouse (barcode scan receive and pick).
3. Lot-based costing (Odoo-style): each batch keeps its own landed cost, COGS uses the exact lot sold rather than weighted average. Useful when an imported batch costs more than a domestic batch of the same SKU.
4. Customer-specific price lists for installers and contractors.
5. Photo on the product card + attribute search (color, size, finish, vendor).
6. eCommerce / catalog website synced with the inventory.
7. Color crossover / "find an equivalent tile" lookup for discontinued items.
8. Sales rep "ups" assignment for walk-ins in the showroom.
9. AI takeoff from floor plans (Houzz-Pro-style) for showroom designers.
10. Loyalty / repeat-customer tagging.

## One-line takeaways I can put in the spec doc

- If I copy one feature from QFloors, copy live margin on the invoice screen.
- If I copy one feature from RFMS, copy the multi-room takeoff with per-room waste %.
- If I copy one feature from Klipboard, copy showroom sample loan tracking.
- If I copy one feature from Cin7, copy batch-as-first-class with landed cost per batch.
- If I copy one feature from Odoo, copy lot-based costing.
- If I copy one feature from ERPNext, copy the entire data model (Item, Batch, Stock Ledger, Pricing Rule, BOM).
- The one feature no global product gets fully right, and the one that will define this tool: the dye-lot mismatch warning when a customer comes back for the same tile.
