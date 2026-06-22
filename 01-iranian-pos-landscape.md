# Iranian POS and Accounting Landscape 2026 (Build vs Buy)

Research date: 2026-06-18. Prices in Toman (T). 1 sqm = mtr murabba.

## Summary

I looked at what is already on the market in Iran before deciding to build anything. Here is what I found:

- The off-the-shelf market is mature. There are at least 7 vendors with a named "tile and ceramics edition" (Holoo APEX, Mahak, Parmis, Siba, Moein, Hesab-Iran, Chortke). The tile-specific features (sqm UoM, two-unit carton-to-meter, code/class/grade, project pricing, cutting/installer commission) are already solved.
- Holoo APEX Tile and Ceramics edition is the default in Iranian tile shops. Price 13.7M T to 61.7M T one-time, network versions up to 4 users, big dealer and training network, full Moadian (e-invoicing) integration, supports code/class/grade, two-unit (carton + sqm), bonus tiering for installers and salesmen. Weak on cloud, the UI is old and ugly, and it locks you in with a hardware key.
- Mahak (the Faroshgahi tile and ceramics edition) is the strongest modern alternative. 10.9M T to 16.9M T one-time, cleaner UI, native Moadian, native two-unit tile support, built-in SMS, one vendor for support nationwide.
- Sepidar Dasht (a System Group / Hamkaran subsidiary) is the safest choice for a small business that wants solid accounting. From 6M T base, sub-modules priced separately. No specific tile pack, but it has multi-unit, Jalali, VAT, Moadian, audited yearly financials, and the deepest accounting backbone. Larger and multi-branch shops use it.
- Hesabfa is the only mature cloud-only Iranian option. 472k T to 2.07M T per month. No tile pack, no two-unit carton-to-sqm logic out of the box, but it has the cleanest API (REST), Moadian, and WooCommerce/PrestaShop plugins. Useful as the thing I sync to if I build my own front-end.
- Building from scratch only makes sense if I am willing to spend 6 to 12 months of my own time AND the shop needs features none of the above ship (a cutting-waste estimator with auto-layout, project-based pricing with several brand sources per project, deep installer payroll, a customer photo library, reporting on brand profitability). Otherwise, buy.
- My recommendation: start by buying Holoo APEX Tile and Ceramics network edition or Mahak Tile and Ceramics Tejari edition for the operational backbone (invoicing, inventory, Moadian, VAT, Jalali, thermal print, multi-user), and only later build a thin custom layer on top for the tile-specific parts (project tracker, cutting-waste calculator, brand-profitability dashboard, customer photo wall) that talks to Holoo or Hesabfa. Do not build the whole thing.

## Feature comparison matrix

Rows are features. Y means supported, P means partial or via addon, N means not supported, ? means unconfirmed. Prices are 2026 retail base, one-time unless marked /mo.

| Feature                              | Holoo APEX Tile | Mahak Tile     | Sepidar Dasht   | Hesabfa Cloud  | Parmis Tile     | Siba Tile     | Moein Tile     | Hesabix (OSS)   |
| ------------------------------------ | --------------- | -------------- | --------------- | -------------- | --------------- | ------------- | -------------- | --------------- |
| Deployment                           | Desktop+net     | Desktop+net    | Desktop+net     | Cloud web      | Desktop+web+cloud | Desktop+net | Desktop+Android| Self-host web   |
| Base price (T)                       | 13.7M to 61.7M  | 10.9M to 16.9M | 6M+ modules     | 472k/mo to 2.07M/mo | 19.8M to 234M | ~7M-15M       | ~5M-12M        | Free (host cost)|
| Tile-specific pack                   | Y               | Y              | N (configurable)| N              | Y               | Y             | Y              | N               |
| Multi-brand SKU (same name, brand)   | Y (code/class)  | Y (group/attr) | Y (custom field)| Y (categories) | Y               | Y             | Y              | P               |
| UoM = square meter                   | Y               | Y              | Y               | Y              | Y               | Y             | Y              | Y               |
| Two-unit carton-to-sqm auto-decrement| Y               | Y              | Y               | P              | Y               | Y             | Y              | N               |
| Lot / batch (shade-lot) tracking     | P (code/class)  | P (serial)     | P (serial)      | P              | P               | P             | P              | N               |
| Cutting-waste-percentage helper      | N               | N              | N               | N              | N               | Y (cut svc)   | N              | N               |
| Jalali calendar                      | Y               | Y              | Y               | Y              | Y               | Y             | Y              | Y               |
| Iranian VAT (ezAfeh)                 | Y               | Y               | Y              | Y              | Y               | Y             | Y              | Y               |
| Moadian e-invoice connector          | Y (native)      | Y (native)      | Y (native)     | Y (free)       | Y               | Y (addon)     | Y              | P               |
| 3 invoice states (sale + quote + return) | Y           | Y              | Y               | Y              | Y               | Y             | Y              | Y               |
| Cash + Card + Transfer + Installment | Y               | Y              | Y               | Y              | Y               | Y             | Y              | P               |
| Inventory levels + reorder point     | Y               | Y              | Y               | Y              | Y               | Y             | Y              | Y               |
| Supplier cost capture                | Y               | Y              | Y               | Y              | Y               | Y             | Y              | Y               |
| Installer / salesman commission      | Y (tiered)      | P (basic)      | Y               | P (custom)     | Y (visitor mgmt)| Y (cut share) | P              | N               |
| Multi-user with roles                | Y (4-user net)  | Y              | Y               | Y (unlimited)  | Y               | Y             | Y              | Y               |
| SMS receipts (Kavenegar / Melipayamak) | Y (addon)     | Y              | Y               | Y              | Y               | Y             | Y              | P               |
| Thermal printer ESC/POS              | Y               | Y              | Y               | Y              | Y               | Y             | Y              | P               |
| A5 / A4 PDF custom invoice template  | Y               | Y              | Y               | Y              | Y               | Y             | Y              | Y               |
| Multi-location (shop + warehouse)    | Y               | Y (high tier)  | Y               | Y              | Y (mid tier)    | Y             | Y              | P               |
| Customer history + balance           | Y               | Y              | Y               | Y (online card)| Y               | Y             | Y              | Y               |
| Brand-level profitability reporting  | P               | P              | Y               | P              | Y               | P             | P              | N               |
| Aged receivables                     | Y               | Y              | Y               | Y              | Y               | Y             | Y              | P               |
| Offline mode (LAN-only)              | Y               | Y              | Y               | N              | Y (windows)     | Y             | Y              | Y               |
| Open / closed source                 | Closed          | Closed         | Closed          | Closed (SaaS)  | Closed          | Closed        | Closed         | Open (AGPL/MIT) |
| Foreign cloud dependency             | None            | None            | None           | None (Iran)    | None            | None          | None           | None            |

## Per-product deep dive

### Holoo APEX, Tile and Ceramics edition

- URL: https://holoo.co.ir/product/کاشی-و-سرامیک and https://holoostore.com
- Vendor: Goruh Fanavari Holoo (group based in Tehran, founded 1377/1998), 500+ dealers nationwide.
- Deployment: Windows desktop, LAN network (1, 2, 4 users), optional "vebservis abri" cloud add-on.
- Price: 13,700,000 T (simple) to 61,700,000 T (the full network 4-user version). Add 3M to 8M T/yr for "tamdid pushtibani" (annual support), which is what gates updates and Moadian connector renewals.
- Strengths:
  - Native "kod va kelas va daraje" (code + class + grade) on every SKU = perfect fit for tile shade-lot, size, grade A/B (darjeh yek/do).
  - Two-unit ("do vahedi"): carton main, square meter sub, auto-conversion in invoicing.
  - Built-in tiered salesman commission ("porsant pelekani") = good fit for the installer commission requirement.
  - Hardware-side: native ESC/POS thermal, banking POS (PEC, Saman, Mellat etc.), barcode scanner, customer display.
  - Native Moadian connector and quarterly VAT files.
  - Biggest dealer and training network in Iran. So if my dad's accountant needs help, they will know Holoo.
- Weaknesses for our use case:
  - The UI looks like 2008. Hard for a young user, but fine for a 50+ year old accountant who is used to it.
  - Hardware dongle (qofl sakhtafzari). Lose it and you pay 4M to 8M T to replace it.
  - Closed source. No public API to build a custom CRM layer on top, only ODBC and a limited export.
  - The cloud version is a remote-desktop wrapper, not real web.
  - No project-based pricing, and tile shops sell to construction projects with mixed brands and staged payment.
- Tile-industry fit: 5/5
- Customization API: ODBC and limited XML import, no REST.
- Source links:
  - https://holoo.co.ir/product/کاشی-و-سرامیک
  - https://holoostore.com/product/نرم-افزار-حسابداری-کاشی-سرامیک-هلو
  - https://help.holoo.co.ir?knowledgebase_category=tiles-ceramics
  - https://emalls.ir/لیست-قیمت_نرم-افزار-حسابداری~Category~456068~Search~holoo

### Mahak (Mahaksoft) Faroshgahi tile and ceramics edition

- URL: https://www.mahaksoft.com/ceramic-tile-accounting-software
- Vendor: Goruh narmafzari Mahak, since 1385/2006, HQ Tehran, branch network including Tabriz.
- Deployment: Windows desktop and LAN. No real web/cloud yet.
- Price: 10,987,000 T to 16,887,000 T one-time. 1 year free support, then ~3M T/yr.
- Strengths:
  - Cleaner UI than Holoo (2026 feel, not 2008).
  - Native sqm calculator: enter length and width, auto-meter raj.
  - Two-unit (carton/pallet plus sqm), shared inventory deduction.
  - Up to 10 price levels per SKU (cash, check, dealer (hamkar), wholesale, retail, project), exactly what a tile shop needs.
  - Native Moadian connector, fasli (quarterly) VAT exports.
  - SMS, thermal print, barcode, customer display, Moadian, all native.
  - 3 product series: Omoumi (general), Tejari (commercial, recommended for our case), Tolidi (manufacturing).
- Weaknesses for our use case:
  - No project-based invoicing (manual workaround).
  - Salesman commission only basic, not tiered.
  - No public REST API. Customizations require Mahak partner.
  - Closed source.
- Tile-industry fit: 5/5
- Customization API: closed, partner-driven.
- Source links:
  - https://www.mahaksoft.com/ceramic-tile-accounting-software
  - https://www.mahaksoft.com/حسابداری-فروشگاهی
  - https://shopmahaksoft.com

### Sepidar Dasht (System Group / Hamkaran Sistem)

- URL: https://www.sepidarsystem.com/products/dasht and https://www.systemgroup.net/products/sepidar
- Vendor: Sepidar Sistem Asia, subsidiary of Hamkaran Sistem (System Group, founded 1366/1987, public on Tehran Stock Exchange, Iran's largest software vendor, 53000+ enterprise clients per Wikipedia).
- Deployment: Windows desktop, LAN, cloud roadmap announced for 1404 ("Sepidar Cloud").
- Price: Dasht base from 6,000,000 T (Paye), Standard and Vizheh tiers higher. Modules (Moadian, extra users, web service, BI) sold separately, 3M to 20M T each. Sepidar (the company-grade product) starts ~12M T base, all-modules typical install 50M to 200M T.
- Strengths:
  - Best accounting backbone in Iran for SMBs. Six-level tafsili shenavar accounts, double-entry done by professional accountants, audited financials.
  - Native Moadian, native VAT, native Jalali.
  - Industry packs for sooper-market, pooshak, lavazem khanegi, lavazem yedeki etc. NO dedicated tile pack but multi-unit + custom fields cover the basics.
  - Backed by a public, audited company. Lowest "vendor-risk" of all options.
  - Strong dealer network and accountant familiarity.
  - 35,000+ Dasht customers.
- Weaknesses for our use case:
  - Not tile-tailored. The sqm + two-unit logic works but you build it yourself via item attributes.
  - Modules nickel-and-dime: SMS panel, Moadian, extra cashier, all extra.
  - UI is functional, not delightful. Heavier learning curve than Mahak.
  - No native cutting-waste or installer-commission specific to tile.
  - Closed source, no REST API for Dasht (Sepidar has limited web service).
- Tile-industry fit: 3.5/5
- Customization API: limited web services on Sepidar tier; Dasht is closed.
- Source links:
  - https://www.sepidarsystem.com/products/dasht
  - https://www.systemgroup.net/products/sepidar
  - https://virateam.com/dasht-price
  - https://en.wikipedia.org/wiki/System_Group

### Hesabfa

- URL: https://www.hesabfa.com
- Vendor: Hesabfa, Shiraz, founded 1395/2016, ~189th-ranked on Tracxn for Iranian software. Unfunded, profitable bootstrapped.
- Deployment: Pure cloud web (Iranian servers, no foreign cloud, so no sanctions exposure). iOS and Android app.
- Price (verified 2026 at hesabfa.com/prices):
  - Tarh 1: 590,000 T/mo (472,000 T/mo annual) - 150 docs/mo
  - Tarh 2: 810,000 T/mo (648,000 T/mo annual) - 400 docs/mo
  - Tarh 3: 1,290,000 T/mo (1,032,000 T/mo annual) - 600 docs/mo
  - Tarh 4: 1,910,000 T/mo (1,528,000 T/mo annual) - 3000 docs/mo
  - Tarh 5: 2,590,000 T/mo (2,072,000 T/mo annual) - unlimited
  - All plans: unlimited users, free Moadian, Form-saz, API.
- Strengths:
  - Only mature Iranian cloud-only accounting. Access from anywhere, no install, no dongle, no backup headaches.
  - REST API ("rabt-e barnameh-nevisi"). I can build the custom tile-shop frontend in React/Next, then sync invoices to Hesabfa for accounting and Moadian. This is the hybrid path between build and buy.
  - Free Moadian connector (most others charge for it).
  - Native bulk price update (critical given Iran's inflation).
  - WooCommerce and PrestaShop plugins are open source on GitHub.
  - Unlimited users on every plan.
- Weaknesses for our use case:
  - No tile-industry pack. Two-unit carton-to-sqm is workable via product attributes but not first-class.
  - No native installer commission, no tiered porsant.
  - No POS-style fast cash interface; it is accountant-shaped UI. Cashier UX is slower than Holoo on a busy day.
  - Cloud = depends on internet. Iran's connectivity in tile bazaars (Meybod, Yazd, Tabriz outskirts) is OK-ish but DNS-poisoning during national filtering events does affect uptime.
- Tile-industry fit: 3/5 by itself, 4.5/5 as integration target for a custom layer.
- Customization API: Public REST API, well-documented in Farsi.
- Source links:
  - https://www.hesabfa.com/prices
  - https://www.hesabfa.com/products/نرم-افزار-حسابداری-بازرگانی
  - https://www.hesabfa.com/view/features

### Parmis (Parmisit)

- URL: https://www.parmisit.com
- Vendor: Parmis, Tehran. ~10+ years in market. Multi-award (Jashnvareh Web, Mobile).
- Deployment: Windows desktop, web, cloud (full three-tier).
- Price: 19.8M T (Paye) to 234M T (Jame) one-time desktop. Cloud from 803,999 T/mo to 6,351,551 T/mo.
- Strengths:
  - Only vendor besides Sepidar with credible desktop + web + cloud all native.
  - Tile-specific edition documented and demoed: sqm UoM, cartonage, "sangbori, kashi va seramik" preset.
  - CRM, basharah-mostari, visitor management (good for B2B sales to project managers).
  - Multi-branch support at standard tier.
- Weaknesses for our use case:
  - Pricier than Mahak/Holoo for equivalent capability.
  - The "tile" preset is more marketing-thick than truly different from generic. Less tile-engineering depth than Holoo or Mahak.
  - Customers report support quality varies by city.
- Tile-industry fit: 4/5
- Customization API: closed, partner-driven.
- Source links:
  - https://www.parmisit.com/products/acconting-software/small-bussiness-solution/نرم-افزار-حسابداری-کاشی-و-سرامیک
  - https://www.parmisit.com/products/acconting-software/pricelist

### Siba (Sibaclub)

- URL: https://sibaclub.com/product/کاشی
- Vendor: Siba, Mashhad. Tel 051-31676. 30+ user ratings on product page.
- Deployment: Windows desktop and LAN. "Bastar-e dorkari" (remote work) via web addon.
- Price: ~7M-15M T (not posted clearly on site, dealer-quoted).
- Strengths:
  - The most tile-aware feature list I found, period:
    - Native length+width per row with auto sqm.
    - Native "khadamat-e borsh, abzar-zani va mohasebeh-ye otomat-e sahm-e kargar dar faktur", meaning cutting service, bevel service, and automatic installer share per invoice line. This is exactly the cutting-waste and installer commission feature I was looking for.
    - Carton/meter dual unit.
    - Up to N price levels (cash, check, dealer).
  - Built-in SMS, customer club, online backup.
  - Native Moadian connector (addon).
- Weaknesses for our use case:
  - Smaller vendor, smaller dealer network than Holoo/Mahak.
  - UI looks early-2010s.
  - Closed source.
- Tile-industry fit: 5/5 (highest, due to cutting/installer logic)
- Customization API: closed.
- Source links:
  - https://sibaclub.com/product/کاشی
  - https://basalam.com/sibaclub/product/10496437

### Moein (Moeinsoft)

- URL: https://moeinsoft.com/product/ceramic-tile-accounting-software
- Vendor: Moein, Tehran.
- Deployment: Windows desktop + companion Android app.
- Price: ~5M to 12M T (Digikala / emalls reports).
- Strengths:
  - Native ceramic and tile pack: combined-sale-in-one-order ("forosh-e tarkibi dar yek sefaresh"), pre-invoice -> invoice conversion, weight and cost calculation.
  - Affordable.
  - Android companion = useful for sales reps visiting construction sites.
- Weaknesses:
  - Smallest vendor of the 7 here, support quality variable.
  - Less Moadian polish.
- Tile-industry fit: 4/5
- Customization API: closed.
- Source links:
  - https://moeinsoft.com/product/ceramic-tile-accounting-software

### Gheyas / Gheyas Plus / Abra (Abra-Shop)

- URL: https://www.gheyas.com
- Vendor: Gheyas Software Group, Tehran, since 1372/1993.
- Deployment: Windows, web, cloud, Android.
- Price (verified):
  - Cloud Faroshgahi from 210,000 T/mo base. Sherkati from 570,000 T/mo.
  - Desktop Faroshgahi from 10,000,000 T one-time. Bazargani 55.4M T. Tolidi 78.4M T.
  - Free Android "Hesabdari shakhsi" and "Faktur faroshgahi rayegan" apps.
- Strengths:
  - Largest range of platforms in one vendor. Iran's only true Windows+Web+Cloud+Android stack from one source.
  - Native Moadian module.
  - Free Android invoice app is genuinely useful for a tile sales rep.
  - "Abra" cloud POS product line targets retail explicitly.
- Weaknesses:
  - No dedicated tile pack.
  - UI inconsistent across platforms.
  - Smaller mind-share in tile shops than Holoo/Mahak.
- Tile-industry fit: 3/5
- Customization API: limited.
- Source links:
  - https://www.gheyas.com
  - https://www.gheyas.com/DemoRegister

### Chortke (Chortke.app)

- URL: https://www.chortke.app
- Vendor: Chortke, Tehran (Maydan-e Salmas).
- Deployment: Cloud + offline-capable web.
- Price: "Eshterak-e madam-ol-omr" (lifetime one-time, installment available). Not publicly listed; dealer-quoted ~15M-40M T.
- Strengths:
  - Modern, attractive UI (the only Iranian SaaS that actually looks like a 2026 product).
  - Offline-online hybrid: can issue invoices offline, sync later. Great for unstable internet.
  - Multi-currency, multi-branch, project tracking.
  - Has a video demonstration specifically for tile/ceramic invoice simplification.
  - REST API claimed (not yet documented publicly).
- Weaknesses:
  - Younger company, smaller customer base. Vendor risk.
  - No dedicated tile pack, but the generic "bazargani" mode covers the basics.
  - Closed source.
- Tile-industry fit: 3/5 by itself, 4/5 with the offline mode benefit.
- Source links:
  - https://www.chortke.app
  - https://www.chortke.app/blog/لیست-بهترین-نرم-افزارهای-حسابداری

### Rayma (Raymasoft)

- URL: https://www.raymasoft.com
- Vendor: Rayma, Tehran. Tel 021-28426151.
- Deployment: Windows desktop, web (beta).
- Price: not posted, dealer-quoted ~8M-20M T. Available on 4-month installments via SnappPay.
- Strengths:
  - Industry packs for sooper-market, restaurant, pooshak. Easy install, easy support.
  - Free initial install, free menu builder, banking POS connectivity to all major Iranian PSPs.
  - Customer Yamen-e POS device flexibility is praised in reviews.
- Weaknesses:
  - No dedicated tile pack (would use Omoumi).
  - Smaller national footprint.
- Tile-industry fit: 2.5/5
- Source links:
  - https://www.raymasoft.com

### Hesab Iran (hesab-iran.ir)

- URL: http://hesab-iran.ir
- Vendor: Hesab Iran, Mashhad, tel 05191010914.
- Deployment: Windows desktop, LAN.
- Price: not publicly listed.
- Strengths:
  - Has industry packs for many sectors plus a dedicated Moadian "vaset" (mediator).
  - Sample-based design custom reports.
- Weaknesses:
  - Limited online presence and reviews.
  - Likely a regional player, support concentrated in Khorasan.
- Tile-industry fit: 3/5 (generic faroshgahi)
- Source links:
  - http://hesab-iran.ir

### Rayvarz (Ray-Saa cloud + Sam-yar)

- URL: https://rayvarz.com
- Vendor: Rayvarz Software Engineering, Tehran (021-84363000). Major Iranian ERP house with 30+ years of state-sector deployments (RayMIS, RayERP, RayBPMS).
- Deployment: On-premise enterprise ERP plus a cloud line called "Raysa" plus a Moadian cloud "Sam-yar" plus a new retail POS "Rayma" (different from Raymasoft above).
- Price: enterprise-only, contact sales. Typical entry above 200M T plus implementation.
- Strengths:
  - Real ERP class. Multi-branch, BPMS, BI, data warehouse, audited financials.
  - Government and large-corp trust.
- Weaknesses for our use case:
  - Overkill for a single tile shop. Implementation alone would cost more than buying Holoo and Mahak combined.
  - Long onboarding, requires a dedicated IT person.
- Tile-industry fit: 2/5 (right tool for a factory with 5+ branches, wrong tool for a single shop).
- Source links:
  - https://rayvarz.com

### Hesabate (Hesabate.com)

- URL: https://hesabate.com
- Vendor: Hesabate Software Co., founded 2009, Arabic/English-speaking but Persian-relevant.
- Deployment: Cloud web, Windows, Android.
- Price: $12/mo per module (ERP, POS, HR). USD-priced.
- Strengths: Multi-module cloud accounting at low price.
- Weaknesses for our use case:
  - NOT an Iranian vendor; USD pricing is a sanctions / payment-rail risk for an Iran-based shop.
  - No Persian UI / no Jalali calendar by default / no Moadian.
- Tile-industry fit: 1/5, disqualified. I list it here only so I remember not to waste time on it.

### Hesabix (open-source Persian POS)

- URL: https://hesabix.ir and https://source.hesabix.ir (mirror), historical https://github.com/morrning/hesabixCore
- Vendor: Independent Iranian developer (morrning, code-name Hesabix).
- License: AGPL, free, self-hosted.
- Deployment: Self-host on Ubuntu 24.04+, Docker available. PHP/Symfony backend.
- Price: Free software + hosting (~150k T/mo on a basic Iranian VPS).
- Strengths:
  - The only Iranian open source accounting platform that was still being actively worked on as of 2026.
  - Native Farsi UI, Jalali, web-based.
  - You can fork it and add tile-specific features. The codebase is small enough to understand in a few weeks.
  - No vendor lock-in.
  - Note: the developer pulled out of GitHub for political reasons (a Microsoft and AI-weapons stance, per their README) and moved to source.hesabix.ir. So the project is driven by ideas, not by money, and support depends on the community.
- Weaknesses:
  - Much less mature than Holoo or Mahak. No tile pack, no two-unit auto-decrement, only basic Moadian.
  - No commercial support contract.
  - You need an engineer who is comfortable with Linux to deploy and maintain it. I can do this, my dad cannot.
  - Small community.
- Tile-industry fit: 2/5 out of the box, 4/5 if I fork it and add features (the open-source advantage).
- Source links:
  - https://hesabix.ir
  - https://github.com/morrning/hesabixCore

### Other open-source Persian options worth knowing (not deep-dived)

- **Amir / FreeAmir** by Jooyeshgar (https://github.com/Jooyeshgar/FreeAmir): Laravel double-entry accounting, GPL, active. Lower abstraction than Hesabix.
- **Frappe Books** (https://github.com/frappe/books): Free desktop accounting (Electron), not Persian-localized by default, but doable.
- **ERPNext + Persian Calendar app** (https://www.kanakinfosystems.com/frappe/apps/15.0/persian_calendar) + nidyasoft/jalali_shamsi_datepicker on GitHub: Full ERP with Jalali support, plus Fadoo organization's Iran localization (https://github.com/FadooIR). This is the most powerful self-host path but requires real engineering capacity.
- **Odoo** with the Fadoo IR localization: workable but Odoo Community is missing core finance features behind Enterprise paywall, and Iranian Odoo expertise is thin.

## Tile-shop reality in Iran

What do real Iranian tile shops use today, from forum threads, vendor case studies, and aggregator listings:

- **Holoo APEX, Tile and Ceramics edition is the default**. Every Holoo dealer page and every "best tile accounting software" listicle (mahaksoft.com, kavoshfarda.com, moshirin.com, see5.net, persiantax.com, sibaclub.com) leads with it. Holoo claims 500+ dealers nationwide. Forum reviews on qa.holoo.co.ir specifically about کاشی و سرامیک confirm widespread use in this segment.
- **Mahak is the strong second**, especially among shops that wanted a cleaner UI or that opened in the last 3-5 years. Its tile page (mahaksoft.com/ceramic-tile-accounting-software) explicitly markets the sqm + two-unit features and screenshots show real tile shop installs.
- **Sepidar Dasht is used by larger shops and chains** (2+ branches, formal accountants), because of the Hamkaran brand trust and stronger financial reporting.
- **Siba, Moein, Parmis** show up in regional pockets, often where a local dealer pushed them.
- Specifically about **Meybod and Lalejin tile manufacturing clusters**: forum and trade-association content (icers.ir, jicers.ir, iranceramco.com, cerampakhsh.com) is dominated by FACTORY-side software (production planning, energy consumption), not RETAIL POS. The factories themselves use Hamkaran Sistem (System Group), Sepidar, or Rayvarz at the enterprise tier. Retail tile shops across cities (the cerampakhsh.com magazine's 10 top brands article, kashisaramic.ir, behtarino.com Meybod tile sellers list) widely advertise Holoo and Mahak in their accounting workflow, with some using Sepidar Dasht for the formal layer.
- Mid-tier and small shops still run on Excel, WhatsApp, and paper notebooks. This is where a build could make sense: a modern, simple tool shaped for tile shops could sell to more than just my dad.
- The Moadian (e-invoicing) push since 1402 is the single biggest reason shops are buying software now. Shops that did not modernize in 2023-2024 are being fined now (1404), which is why every vendor puts "ettesal be samaneh-ye Moadian" first in their feature list.

Sources: https://moshirin.com/blog/accounting-software, https://www.chortke.app/blog/لیست-بهترین-نرم-افزارهای-حسابداری, https://see5.net/blog/best-accounting-software, https://persiantax.com/article/نرم-افزار-حسابداری-فروشگاهی-و-شرکتی, https://pact.ir/news.cfm?id=184, https://yaritamin.com/comparison-of-accounting-software, https://www.aparat.com/v/feQhj (Chortke tile invoice demo).

## Open-source Persian POS contenders

Ranked by how realistic each is for me to fork and self-host:

1. **Hesabix** (https://hesabix.ir, https://github.com/morrning/hesabixCore). Persian-first, Jalali-native, web-based, AGPL. The right starting point IF the build path is chosen. Codebase is Symfony+PHP, around 2000 commits. Maturity ~30% of Holoo, but tile features are absent everywhere except Holoo/Mahak/Siba anyway, so the gap is smaller than it looks.
2. **FreeAmir / Amir** (https://github.com/Jooyeshgar/FreeAmir, GPL, Laravel). Active. Stronger foundation for double-entry. Less of a POS, more of an accounting engine. Persian UI.
3. **ERPNext + Persian Calendar app + jalali_shamsi_datepicker** + l10n-iran (Fadoo's fork): Most complete feature set on this list, but heaviest deployment. Real ERP. Python/MariaDB. Active Iranian community on Frappe forum (discuss.frappe.io thread "Multiple date support, adding solar persian Date").
4. **Odoo Community + Fadoo IR localization** (https://github.com/FadooIR): Workable but Odoo Community is feature-thin without Enterprise, and Iranian Odoo consultants are pricey for a one-shop deal.
5. **Frappe Books**: Free, desktop, multilingual. Lacks Jalali by default and lacks Persian translations. Realistic only as a personal-finance tool.

No tile-industry open-source pack exists in Persian. Whichever base is picked, the tile features must be built.

## Recommendation

Buy for the backbone. Build a thin layer on top later, if at all.

This is the path I think works best for my dad's shop:

1. Buy Holoo APEX Tile and Ceramics, Network 2-user, this quarter. About 25M to 35M T all-in. Get the dealer install, the thermal printer, the Moadian module renewal, and a 1-year support contract. This solves Moadian compliance this week and gives my dad a tool any local accountant can support. Holoo is the same thing in Iran that QuickBooks is for US small business: not pretty, not modern, but everywhere and dependable.
2. At the same time, try Mahak Tile and Ceramics Tejari for 30 days. If my dad finds the Holoo UI too painful, Mahak is the safer modern fallback at a similar price. This choice belongs to whoever sits at the cashier 8 hours a day, not to me.
3. Do not build from scratch as the main system. Holoo, Mahak, and Siba already cover the Iranian tile-shop POS niche too well to justify 6 to 12 months of my time on the basics (sqm UoM, Moadian, VAT, thermal print, multi-user roles, Jalali, customer history, aged receivables). Building these from zero loses on every front: time to value, accountant familiarity, keeping up with Moadian as the law changes, dealer support.
4. Do build a thin custom CRM layer on top, but only after the backbone has been live for 60 days, and only if the real data shows the shop needs features the bought system cannot give. The likely ones:
   - A project tracker that groups all invoices and returns for one construction site (multi-brand, multi-phase, staged payment).
   - A cutting-waste and layout helper (input room size, get the suggested tile count with a waste percentage).
   - A brand-profitability dashboard (which third-party brand actually makes margin after returns and breakage).
   - A customer photo wall (upload bathroom and kitchen photos, link them to invoices, send via WhatsApp).
   - An installer payroll module (commission per sqm, per cut, settled monthly).
   If Holoo's ODBC is too limited, sync to Hesabfa's REST API instead: keep the books in Hesabfa cloud, build the custom UI in Next.js, push invoices over the API. For one shop and one developer, this is the only build path that pays back the effort.
5. Skip Sepidar Dasht as the main system unless the shop is already multi-branch. It is good software but it is too much for a single tile shop, and the per-module pricing adds up fast.
6. Skip self-hosting Hesabix as the main system unless I want to spend 200+ hours on devops and porting tile features. Keep it in mind for the later custom layer if Hesabfa's data layer turns out too limiting.

Bottom line: this is a buy decision, with the option to build on top later. That option is where my CS background actually helps. I should not waste it reinventing invoice numbering.
