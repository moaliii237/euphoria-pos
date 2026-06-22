# Demo and Trial Links (verified 2026-06-18)

I want to try these before I decide buy-only vs buy-plus-build. All three are tile-specific Iranian accounting products with Moadian built in.

## 1. Holoo APEX Tile and Ceramics (هلو کاشی و سرامیک) - the backbone I lean to

- **Product page:** https://holoo.co.ir/product/%DA%A9%D8%A7%D8%B4%DB%8C-%D9%88-%D8%B3%D8%B1%D8%A7%D9%85%DB%8C%DA%A9
- **Main site (free download button):** https://holoo.co.ir
- **Free downloads (single-user and network):** https://holoocity.com (search "دانلود")
- **Tile-panel help / knowledge base:** https://help.holoo.co.ir?knowledgebase_category=tiles-ceramics

What the site confirms (important):
- **Moadian is integrated and FREE.** Holoo's homepage says the Moadian (سامانه مودیان) connector is bundled at no extra cost. This is exactly the legally-hard part I said I should not build.
- Tile-specific: code + class + grade per item (کد و کلاس و درجه), several price levels per item, two units of measure per item (sqm + box), tiered commission (پورسانت پلکانی), purchase/sale history per item and per customer, waybill print without prices (for when the warehouse and showroom are separate).
- Scale: 500 active dealers, about 1,000,000 users, 150 industry-specific versions, 27 years in business.
- Desktop Windows. Single-user and network (4 concurrent users, expandable).
- I can download and try it free; activation needs a purchased serial.

## 2. Hesabfa (حسابفا) - the build-on-top target (cloud + REST API)

- **Main site + demo:** https://www.hesabfa.com (buttons: "مشاهده دمو" view demo, "رایگان شروع کنید" start free)
- **15-day free trial:** sign up at https://www.hesabfa.com, the activation link comes by email
- **Pricing:** https://www.hesabfa.com/prices
- **API docs:** linked from the pricing page ("راهنمای مستندات API")

What the site confirms:
- The cheapest plan (Plan 1) is **472,000 Toman/month** (annual) and already includes: Moadian (سامانه مودیان), installment sales (فروش اقساطی), the REST API (رابط برنامه‌نویسی), and marketer/installer management (مدیریت بازاریابان).
- Fully online, no install, works from any device including from home. This is the cloud option.
- The only Iranian tool here with a real two-way REST API. So if I later build the custom tile-brain (dye-lot warning, brand dashboard), this is what it plugs into.
- Note: cloud means if the internet is down the shop cannot sell. That is the tradeoff to weigh against Holoo desktop.

## 3. Mahak (محک) Tile and Ceramics - the strong alternative backbone

- **Tile product page + free demo form:** https://www.mahaksoft.com/ceramic-tile-accounting-software
- **Demo request:** https://www.mahaksoft.com/%D9%85%D8%AD%D8%B5%D9%88%D9%84%D8%A7%D8%AA-%D8%AD%D8%B3%D8%A7%D8%A8%D8%AF%D8%A7%D8%B1%DB%8C-%D9%85%D8%AD%DA%A9/%D8%AF%D8%B1%D8%AE%D9%88%D8%A7%D8%B3%D8%AA-%D8%AF%D9%85%D9%88-%D9%86%D8%B1%D9%85-%D8%A7%D9%81%D8%B2%D8%A7%D8%B1%D8%AD%D8%B3%D8%A7%D8%A8%D8%AF%D8%A7%D8%B1%DB%8C
- **Price:** 10,987,000 to 16,887,000 Toman (one-time, by level)

What the site confirms:
- Built for tile shops: price by dimension and sqm, size and color attributes per item, real-time stock with min-stock reorder point, multi-warehouse and transfers at higher levels.
- Moadian connector, VAT, quarterly buy/sell tax export, per-invoice profit.
- Desktop, downloadable demo + free consultation.

## 4. Parmis (پارمیس) Tile - second alternative

- **Tile product page + free demo:** https://www.parmisit.com/products/acconting-software/small-bussiness-solution
- Desktop and web variants, tile-specific, Moadian.

## How I use the demos (30-minute test plan)

I take a real recent paper receipt to the demo and try to reproduce it. I check each:

1. Can I add the SAME tile name under TWO different brands as two separate items? (multi-brand)
2. Can I sell by square meter and have it round to whole boxes?
3. Can I record the lot/batch number on a line, and does it warn on a repeat customer pulling a different lot? (Holoo and Mahak: I ask the dealer directly, this is the one feature that may be missing)
4. Does a sale transmit to Moadian and come back with a tax serial?
5. Three states: a paid sale, a quote/hold the customer might return for, and a cancel/return.
6. Does it print on MY thermal printer in clean Persian?
7. Installer commission and a brand-level monthly sales report.

Items 1, 2, 4, 5, 6, 7 are likely all YES on Holoo/Mahak. Item 3 (live dye-lot warning) is the one that may need the custom build-on-top later via Hesabfa's API.
