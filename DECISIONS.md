# Architecture Decisions (locked)

Captured 2026-06-18 from my first-round answers. I update this file as I make more decisions.

## Decisions made

| # | Question | Decision | Implication |
|---|---|---|---|
| 1 | Business shape | Factory with retail showroom | Multi-brand SKU is essential. I track our own brand AND third-party brands in the same catalog. I track supplier cost on resold brands for margin reporting. Later I may link showroom invoices back to factory production runs (out of MVP). |
| 2 | Deployment shape | Web app self-hosted in Iran | Tech stack: Next.js or similar + Postgres. Hosting: ParsPack, Arvan Cloud, or IranServer. Browser on the shop PCs. Owner can view from home. Needs stable internet (still open: how stable). Backup is a priority. |
| 3 | Build vs Buy | DECIDED (2026-06-18): I build my own app. I use the demos + competitors only as the quality bar I want to beat. | I build the full app myself (my own system of record + tile-brain + cashier UX). For the one legally-hard part (Moadian transmission), the app does NOT self-certify. It POSTs fiscal invoices to a certified provider's API (معتمد) and gets back the tax reference. Hesabfa API or a dedicated fiscal-API provider is the transmission pipe. This keeps "build my own" while staying legal. I am still researching the exact API path and writing a best-of spec. |
| 4 | Inventory depth | Full inventory + lot/batch tracking | Correct for tile. Stock levels per SKU. Lot number on every box and every invoice line. A mismatch warning when a returning customer's reorder pulls from a different lot. The live mid-sale warning needs a two-way engine (Hesabfa REST), not read-only Holoo ODBC. |

## New finding (2026-06-18): Moadian e-invoicing

سامانه مودیان (Moadian) real-time e-invoicing to the Tax Org is legally mandatory for VAT-registered businesses. As a solo developer I can't pass certification myself, so transmission must route through a certified provider (معتمد مالیاتی). This means:

- I do NOT build the tax connector myself. I buy a backbone that ships one (Holoo, Mahak, Hesabfa).
- The fiscal receipt handed to the customer must be the transmitted one carrying its returned tax serial. So I do not print a fiscal receipt before the backbone confirms acceptance.
- GATE: I confirm the shop is already enrolled (tax memory ID, registered key, economic code) with dad's accountant. If it is not enrolled, then enrollment is the critical path, not the software.

## Reopened: web vs desktop

This file locks "web app self-hosted in Iran" but 3 of my 4 research notes lean desktop-first (offline selling during internet outages, native USB thermal printing). If I take the buy path (Holoo desktop), the conflict goes away. If I build custom on web, I inherit a print-helper requirement and a weakness at selling during an outage. I want to give this a real 5-minute reconsideration before I write any code. Right now it is unresolved.

## Decisions still pending

- UI language (default Persian RTL, confirm bilingual yes/no)
- Currency display (default Toman, confirm)
- Date display (default Jalali, confirm dual yes/no)
- Single shop or multiple branches
- Internet reliability at the shop (decides offline-first weight)
- Number of users (1 vs 2-3 vs 5+)
- Receipt printer (thermal/A5/A4 + model)
- SMS to customer yes/no (Kavenegar wiring)
- Payment tracking depth (cash/card/transfer split + installments yes/no)
- Cutting waste default (8/10/12 percent)
- VAT on receipts yes/no
- Installer commission tracking yes/no
- Supplier cost tracking yes/no
- Budget for the build
- Approximate number of SKUs in the catalog (50 vs 500 vs 5000) drives the Excel import need

## Constraints from the locked decisions

- **No Electron / Tauri.** Web app is locked.
- **Hosting must be inside Iran.** No Vercel, no AWS. Choices: ParsPack, Arvan Cloud, IranServer, Server.ir.
- **Need a backup story.** Web hosting means a single point of failure. Plan: nightly Postgres dump to ParsPack object storage + a local USB copy.
- **Need an offline-friendly mode if the shop loses internet.** TanStack Query with optimistic mutations and an outbox queue is the lightest path. A PWA with SQLite-Wasm is the heaviest. I pick after I know how reliable the internet is.
- **Multi-brand catalog is first-class.** Brand is a column, and a SKU is brand + product, not just a product name.
- **Lot/batch is first-class on the invoice line.** This adds a join table and a warning UX.
