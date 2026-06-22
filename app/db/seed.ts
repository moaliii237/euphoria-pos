// Demo seed so the app shows real tiles on first run. Idempotent: only runs when empty.
// Deliberately includes the same product name under two brands to prove the multi-brand rule,
// and two lots of one sku to make the dye-lot warning demonstrable.

import { sql } from "drizzle-orm";
import { format as jf } from "date-fns-jalali";
import type { DB } from "./index";
import { hashPassword } from "../lib/auth-core";
import {
  uom, format, location, brand, supplier, product, sku, priceHistory,
  installer, customer, lot, inventory, invoice, invoiceLine, payment,
  invoiceTaxSubmission, supplierLedger, event, appUser, setting, productSupplier,
} from "./schema";

export async function seedIfEmpty(db: DB) {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(uom);
  if (count > 0) return; // already seeded

  // --- developer (vendor) account: ALWAYS seeded, so you can create each business's owner ---
  // Credentials are overridable per install via env, so each shop can get its own provisioning
  // password instead of a shared default. Falls back to dev/dev1234 only for local development.
  const devUser = process.env.EUPHORIA_DEV_USER || "dev";
  const devPass = process.env.EUPHORIA_DEV_PASS || "dev1234";
  await db.insert(appUser).values([
    { username: devUser, displayName: "برنامه‌نویس", passwordHash: hashPassword(devPass), role: "developer" },
  ]);

  // --- units of measure (with Moadian codes) ---
  const u = await db.insert(uom).values([
    { code: "sqm", nameFa: "متر مربع", nameEn: "m2", category: "area", moadianCode: "1645" },
    { code: "box", nameFa: "کارتن", nameEn: "box", category: "count", moadianCode: "1616" },
    { code: "piece", nameFa: "عدد", nameEn: "piece", category: "count", moadianCode: "1613" },
    { code: "kg", nameFa: "کیلوگرم", nameEn: "kg", category: "weight", moadianCode: "1627" },
    { code: "bag", nameFa: "کیسه", nameEn: "bag", category: "count", moadianCode: "1616" },
  ]).returning({ id: uom.id, code: uom.code });
  const uid = (c: string) => u.find((x) => x.code === c)!.id;

  // --- formats ---
  const f = await db.insert(format).values([
    { code: "60x60", nameFa: "۶۰x۶۰", nominalWCm: "60", nominalHCm: "60" },
    { code: "15x15", nameFa: "۱۵x۱۵", nominalWCm: "15", nominalHCm: "15" },
    { code: "10x40", nameFa: "۱۰x۴۰", nominalWCm: "10", nominalHCm: "40" },
    { code: "7.5x30", nameFa: "۷.۵x۳۰", nominalWCm: "7.5", nominalHCm: "30" },
  ]).returning({ id: format.id, code: format.code });
  const fid = (c: string) => f.find((x) => x.code === c)!.id;

  // --- locations ---
  const loc = await db.insert(location).values([
    { code: "SHOWROOM", nameFa: "نمایشگاه", isSellable: true },
    { code: "STORE", nameFa: "انبار", isSellable: true },
  ]).returning({ id: location.id, code: location.code });
  const showroom = loc.find((x) => x.code === "SHOWROOM")!.id;

  // --- default settings (always) ---
  await db.insert(setting).values([
    { key: "business_name", value: "Euphoria" },
    { key: "daily_target_rial", value: "200000000" },     // 20M Toman / day
    { key: "monthly_target_rial", value: "3000000000" },  // 300M Toman / month
  ]);

  // A clean production install stops here: only the vendor (developer) account + base data exist.
  // The vendor then creates the business owner; the owner creates the rest of the staff.
  // Demo content is seeded only when SEED_DEMO is not "false".
  if (process.env.SEED_DEMO === "false") return;

  // --- demo users (the shop's owner, accountant, two sellers) ---
  const users = await db.insert(appUser).values([
    { username: "owner", displayName: "مدیر", passwordHash: hashPassword("owner1234"), role: "owner" },
    { username: "hesab", displayName: "حسابدار", passwordHash: hashPassword("hesab1234"), role: "accountant" },
    { username: "foroush", displayName: "علی فروشنده", passwordHash: hashPassword("foroush1234"), role: "employee" },
    { username: "reza", displayName: "رضا فروشنده", passwordHash: hashPassword("reza1234"), role: "employee" },
  ]).returning({ id: appUser.id, username: appUser.username });
  const userId = (n: string) => users.find((u) => u.username === n)!.id;
  const sellers = [userId("foroush"), userId("reza"), userId("owner")];

  // --- brands (one own, two resold) ---
  const b = await db.insert(brand).values([
    { name: "Euphoria", nameFa: "Euphoria", country: "Iran", isOwnBrand: true },
    { name: "Marca Corona", nameFa: "مارکا کرونا", country: "Italy" },
    { name: "Cerasarda", nameFa: "چراساردا", country: "Italy" },
  ]).returning({ id: brand.id, name: brand.name });
  const bid = (n: string) => b.find((x) => x.name === n)!.id;

  const sups = await db.insert(supplier).values([
    { name: "Tehran Tile Import", phone: "02112345678", leadTimeDays: 30 },
    { name: "Sardinia Trading", phone: "02187654321", leadTimeDays: 45 },
  ]).returning({ id: supplier.id });
  const sup1 = sups[0].id, sup2 = sups[1].id;

  // --- products (note: "Mocha 60x60" appears under TWO brands = two rows) ---
  const p = await db.insert(product).values([
    {
      brandId: bid("Euphoria"), name: "Mocha 60x60", nameFa: "موکا ۶۰x۶۰", category: "tile",
      formatId: fid("60x60"), pieceAreaSqm: "0.3600", piecesPerBox: 4, boxSqm: "1.4400",
      shadeVariation: "V2", usage: "floor", primaryUomId: uid("box"), sellInUomId: uid("sqm"),
      shenaseKala: "2680111110001", moadianVatRate: "0.1000",
    },
    {
      brandId: bid("Marca Corona"), supplierId: sup1, name: "Mocha 60x60", nameFa: "موکا ۶۰x۶۰ (مارکا کرونا)",
      category: "tile", formatId: fid("60x60"), pieceAreaSqm: "0.3600", piecesPerBox: 3, boxSqm: "1.0800",
      shadeVariation: "V3", usage: "floor", primaryUomId: uid("box"), sellInUomId: uid("sqm"),
      shenaseKala: "2680111110002", moadianVatRate: "0.1000",
    },
    {
      brandId: bid("Euphoria"), name: "Bianco 15x15", nameFa: "بیانکو ۱۵x۱۵", category: "tile",
      formatId: fid("15x15"), pieceAreaSqm: "0.0225", piecesPerBox: 44, boxSqm: "0.9900",
      shadeVariation: "V1", usage: "wall", primaryUomId: uid("box"), sellInUomId: uid("sqm"),
      shenaseKala: "2680111110003", moadianVatRate: "0.1000",
    },
    {
      brandId: bid("Cerasarda"), supplierId: sup2, name: "Sardinia Blue Hex", nameFa: "هگز آبی ساردینیا",
      category: "tile", formatId: fid("15x15"), pieceAreaSqm: "0.0200", piecesPerBox: 50, boxSqm: "1.0000",
      shadeVariation: "V3", usage: "wall", primaryUomId: uid("box"), sellInUomId: uid("sqm"),
      shenaseKala: "2680111110004", moadianVatRate: "0.1000",
    },
    {
      brandId: bid("Euphoria"), name: "Tile Glue 25kg", nameFa: "چسب کاشی ۲۵ کیلویی", category: "glue",
      primaryUomId: uid("bag"), sellInUomId: uid("bag"), shenaseKala: "2680999990001", moadianVatRate: "0.1000",
    },
  ]).returning({ id: product.id, name: product.name, brandId: product.brandId });

  // --- skus (1:1 with product here) ---
  const skuRows = await db.insert(sku).values(
    p.map((pr, i) => ({ productId: pr.id, skuCode: `SKU-${1000 + i}` }))
  ).returning({ id: sku.id, productId: sku.productId });
  const skuOf = (productId: number) => skuRows.find((s) => s.productId === productId)!.id;

  // --- current prices (Rial per sqm / per bag) ---
  const now = new Date();
  await db.insert(priceHistory).values([
    { skuId: skuOf(p[0].id), uomId: uid("sqm"), unitPriceRial: 1_200_000, costRial: 820_000, effectiveFrom: now },
    { skuId: skuOf(p[1].id), uomId: uid("sqm"), unitPriceRial: 2_650_000, costRial: 1_900_000, effectiveFrom: now },
    { skuId: skuOf(p[2].id), uomId: uid("sqm"), unitPriceRial: 980_000, costRial: 640_000, effectiveFrom: now },
    { skuId: skuOf(p[3].id), uomId: uid("sqm"), unitPriceRial: 3_400_000, costRial: 2_500_000, effectiveFrom: now },
    { skuId: skuOf(p[4].id), uomId: uid("bag"), unitPriceRial: 850_000, costRial: 560_000, effectiveFrom: now },
  ]);

  // --- multi-supplier mapping: the SAME Euphoria Mocha tile is bought from two suppliers, each
  // calling it a DIFFERENT name. Our receipt always says "موکا ۶۰x۶۰"; the driver's حواله to each
  // garage prints that garage's own name. ---
  await db.insert(productSupplier).values([
    { productId: p[0].id, supplierId: sup1, supplierProductName: "موکا کلاسیک", supplierSku: "TTI-MC60", costRial: 820_000, isPreferred: true },
    { productId: p[0].id, supplierId: sup2, supplierProductName: "براون ۶۰x۶۰", supplierSku: "SAR-BRN60", costRial: 860_000, isPreferred: false },
    { productId: p[3].id, supplierId: sup2, supplierProductName: "هگز آبی کلکسیون", costRial: 2_500_000, isPreferred: true },
  ]);

  // --- lots: the first tile gets TWO lots (so the dye-lot warning is demonstrable) ---
  const lots = await db.insert(lot).values([
    { skuId: skuOf(p[0].id), lotCode: "L24-A07", caliber: "6", receivedAt: now },
    { skuId: skuOf(p[0].id), lotCode: "L24-B02", caliber: "7", receivedAt: now },
    { skuId: skuOf(p[1].id), lotCode: "MC-2024-11", caliber: "4", receivedAt: now },
    { skuId: skuOf(p[2].id), lotCode: "L24-W01", caliber: "3", receivedAt: now },
    { skuId: skuOf(p[3].id), lotCode: "CS-A1", caliber: "2", receivedAt: now },
  ]).returning({ id: lot.id, skuId: lot.skuId, lotCode: lot.lotCode });

  // --- inventory (boxes on hand per sku+lot at the showroom) ---
  await db.insert(inventory).values([
    { skuId: skuOf(p[0].id), lotId: lots[0].id, locationId: showroom, qtyOnHand: "40" },
    { skuId: skuOf(p[0].id), lotId: lots[1].id, locationId: showroom, qtyOnHand: "120" },
    { skuId: skuOf(p[1].id), lotId: lots[2].id, locationId: showroom, qtyOnHand: "65" },
    { skuId: skuOf(p[2].id), lotId: lots[3].id, locationId: showroom, qtyOnHand: "200" },
    { skuId: skuOf(p[3].id), lotId: lots[4].id, locationId: showroom, qtyOnHand: "8" },
    { skuId: skuOf(p[4].id), locationId: showroom, qtyOnHand: "75" },
  ]);

  // --- installer + a couple of customers ---
  const [inst] = await db.insert(installer).values([
    { name: "استاد رضایی", phone: "09120000000", defaultCommissionPct: "5.00" },
  ]).returning({ id: installer.id });

  // birthdays: one is TODAY, two more this month, one in another month (so the page has data)
  const tnow = new Date();
  const tjm = Number(jf(tnow, "M")), tjd = Number(jf(tnow, "d"));
  const d2 = tjd <= 23 ? tjd + 4 : tjd - 4;
  const d3 = tjd <= 10 ? tjd + 12 : tjd - 8;
  const custRows = await db.insert(customer).values([
    { phone: "09121111111", firstName: "علی", lastName: "محمدی", customerType: "retail", city: "تهران", introducedBy: inst.id,
      birthJYear: 1370, birthJMonth: tjm, birthJDay: tjd },
    { phone: "09122222222", firstName: "شرکت", lastName: "آبادگران", customerType: "contractor",
      city: "اصفهان", economicCode: "411222333444", nationalId: "10100000000", postalCode: "8100000000" },
    { phone: "09123333333", firstName: "رضا", lastName: "کریمی", customerType: "retail", city: "مشهد",
      birthJYear: 1365, birthJMonth: tjm, birthJDay: d2 },
    { phone: "09124444444", firstName: "مهندس", lastName: "تهرانی", customerType: "contractor", city: "تهران",
      birthJYear: 1360, birthJMonth: tjm, birthJDay: d3 },
    { phone: "09125555555", firstName: "سارا", lastName: "احمدی", customerType: "retail", city: "شیراز",
      birthJYear: 1375, birthJMonth: (tjm % 12) + 1, birthJDay: 5 },
  ]).returning({ id: customer.id });

  // ----- historical sales across the last ~7 months (powers the reports/charts) -----
  const saleSkus = [
    { skuId: skuOf(p[0].id), price: 1_200_000, cost: 820_000, lotId: lots[1].id }, // Mocha Euphoria
    { skuId: skuOf(p[1].id), price: 2_650_000, cost: 1_900_000, lotId: lots[2].id }, // Mocha Marca Corona
    { skuId: skuOf(p[2].id), price: 980_000, cost: 640_000, lotId: lots[3].id }, // Bianco Euphoria
    { skuId: skuOf(p[3].id), price: 3_400_000, cost: 2_500_000, lotId: lots[4].id }, // Sardinia
  ];
  const sqmU = uid("sqm");
  const day = 86400000;
  // [daysAgo, skuIndex, custIndex, sqm, discountPct]
  const plan: [number, number, number, number, number][] = [
    [205, 0, 0, 40, 0], [198, 2, 2, 60, 5], [180, 1, 3, 25, 0],
    [165, 0, 1, 120, 10], [150, 3, 0, 15, 0], [142, 2, 4, 35, 0],
    [128, 1, 3, 30, 0], [120, 0, 2, 50, 5], [110, 2, 1, 80, 0],
    [95, 3, 3, 20, 0], [88, 0, 0, 45, 0], [76, 1, 4, 28, 0],
    [60, 2, 2, 65, 5], [52, 0, 3, 90, 0], [44, 3, 0, 18, 0],
    [33, 1, 1, 40, 10], [22, 2, 4, 55, 0], [12, 0, 2, 70, 0],
    [6, 3, 1, 22, 0], [2, 1, 3, 33, 0],
    [0, 0, 0, 35, 0], [0, 2, 2, 50, 5], [0, 1, 3, 22, 0], // today
  ];
  let invNo = 1000;
  for (const [daysAgo, si, ci, sqm, disc] of plan) {
    const s = saleSkus[si];
    const when = new Date(Date.now() - daysAgo * day);
    const gross = Math.round(sqm * s.price);
    const discount = Math.round((gross * disc) / 100);
    const net = gross - discount;
    const vat = Math.round(net * 0.1);
    const total = net + vat;
    invNo++;
    const [inv] = await db.insert(invoice).values({
      invoiceNo: `INV-${invNo}`, customerId: custRows[ci].id, salespersonId: sellers[invNo % sellers.length],
      status: "confirmed_paid",
      subtotalRial: gross, discountRial: discount, vatRial: vat, totalRial: total, paidRial: total,
      moadianInty: 1, moadianInp: 1, moadianIns: 1, moadianSetm: 1, createdAt: when, confirmedAt: when,
    }).returning({ id: invoice.id });
    await db.insert(invoiceLine).values({
      invoiceId: inv.id, skuId: s.skuId, lotId: s.lotId, uomId: sqmU, qty: String(sqm), sqmOrdered: String(sqm),
      unitPriceRial: s.price, costRial: s.cost, discountPct: String(disc), discountRial: discount,
      vatRate: "0.1000", vatRial: vat, lineTotalRial: net,
    });
    await db.insert(payment).values({ invoiceId: inv.id, method: "cash", amountRial: total, receivedAt: when });
    await db.insert(invoiceTaxSubmission).values({
      invoiceId: inv.id, submissionStatus: "accepted",
      taxid: `SEED${invNo}`.padEnd(22, "0").slice(0, 22), submittedAt: when, attempts: 1,
    });
  }

  // ----- supplier ledger: what we owe each supplier (purchases minus payments) -----
  await db.insert(supplierLedger).values([
    { supplierId: sup1, kind: "purchase", deltaRial: 850_000_000, note: "خرید کاشی موکا", at: new Date(Date.now() - 160 * day) },
    { supplierId: sup1, kind: "payment", deltaRial: -500_000_000, note: "پرداخت چک", at: new Date(Date.now() - 120 * day) },
    { supplierId: sup1, kind: "purchase", deltaRial: 420_000_000, note: "خرید مجدد", at: new Date(Date.now() - 40 * day) },
    { supplierId: sup2, kind: "purchase", deltaRial: 610_000_000, note: "خرید هگز ساردینیا", at: new Date(Date.now() - 90 * day) },
    { supplierId: sup2, kind: "payment", deltaRial: -610_000_000, note: "تسویه کامل", at: new Date(Date.now() - 30 * day) },
  ]);

  // ----- calendar reminders (home page): spread across the month + next month -----
  const tjy = Number(jf(tnow, "yyyy"));
  const nextM = tjm === 12 ? 1 : tjm + 1;
  const nextY = tjm === 12 ? tjy + 1 : tjy;
  await db.insert(event).values([
    { kind: "driver", title: "تحویل کاشی موکا به انبار", jyear: tjy, jmonth: tjm, jday: tjd, customerId: custRows[3].id },
    { kind: "cheque_in", title: "چک دریافتی از شرکت آبادگران", jyear: tjy, jmonth: tjm, jday: 5, amountRial: 120_000_000, customerId: custRows[1].id },
    { kind: "customer", title: "پیگیری سفارش مهندس تهرانی", jyear: tjy, jmonth: tjm, jday: 12, customerId: custRows[3].id },
    { kind: "cheque_out", title: "چک پرداختی به تأمین‌کننده تهران", jyear: tjy, jmonth: tjm, jday: 18, amountRial: 90_000_000 },
    { kind: "cheque_out", title: "اجاره مغازه", jyear: nextY, jmonth: nextM, jday: 1, amountRial: 60_000_000 },
    { kind: "cheque_in", title: "چک دریافتی رضا کریمی", jyear: nextY, jmonth: nextM, jday: 8, amountRial: 45_000_000, customerId: custRows[2].id },
  ]);
}
