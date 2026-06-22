import "server-only";
import { and, desc, eq, gte, isNull, inArray, lte, sql } from "drizzle-orm";
import { format as jmonth, newDate, getDay, getDaysInMonth } from "date-fns-jalali";
import { getDb } from "@/db";
import {
  product, brand, format, sku, priceHistory, inventory, lot, customer, invoice,
  uom, invoiceLine, payment, invoiceTaxSubmission, supplier, supplierLedger, deliveryNote, messageLog, event,
  appUser, setting, productSupplier, printTemplate,
} from "@/db/schema";

export interface AgendaItem {
  id: number; kind: string; title: string; jyear: number; jmonth: number; jday: number;
  amountRial: number | null; status: string; customerName: string | null;
}

const JM = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const JM_SHORT = ["فرو", "ارد", "خرد", "تیر", "مرد", "شهر", "مهر", "آبا", "آذر", "دی", "بهم", "اسف"];
function jKey(d: Date) {
  const y = jmonth(d, "yyyy");
  const m = Number(jmonth(d, "M"));
  return { key: `${y}-${m}`, label: JM_SHORT[m - 1], full: `${JM[m - 1]} ${y}` };
}

export interface SaleLot {
  id: number;
  lotCode: string;
  caliber: string | null;
  onHand: number; // boxes
}

export interface SaleItem {
  skuId: number;
  productId: number;
  productName: string;
  brandName: string;
  brandIsOwn: boolean;
  formatCode: string | null;
  boxSqm: number | null;
  sellUnit: string; // 'sqm' | 'bag' ...
  sellUnitFa: string;
  unitPriceRial: number;
  costRial: number | null;
  shenaseKala: string | null;
  vatRate: number;
  totalBoxes: number;
  lots: SaleLot[];
}

/** Everything the catalog and the invoice editor need: sku + price + stock by lot. */
export async function getSaleItems(): Promise<SaleItem[]> {
  const db = await getDb();

  const rows = await db
    .select({
      skuId: sku.id,
      productId: product.id,
      productName: product.nameFa,
      brandName: brand.nameFa,
      brandIsOwn: brand.isOwnBrand,
      formatCode: format.code,
      boxSqm: product.boxSqm,
      sellUnit: sql<string>`su.code`,
      sellUnitFa: sql<string>`su.name_fa`,
      unitPriceRial: priceHistory.unitPriceRial,
      costRial: priceHistory.costRial,
      shenaseKala: product.shenaseKala,
      vatRate: product.moadianVatRate,
    })
    .from(sku)
    .innerJoin(product, eq(sku.productId, product.id))
    .innerJoin(brand, eq(product.brandId, brand.id))
    .leftJoin(format, eq(product.formatId, format.id))
    .innerJoin(sql`uom su`, sql`su.id = ${product.sellInUomId}`)
    .leftJoin(priceHistory, and(eq(priceHistory.skuId, sku.id), isNull(priceHistory.effectiveTo)))
    .where(eq(sku.isActive, true));

  // stock + lots per sku
  const inv = await db
    .select({
      skuId: inventory.skuId,
      lotId: lot.id,
      lotCode: lot.lotCode,
      caliber: lot.caliber,
      onHand: inventory.qtyOnHand,
    })
    .from(inventory)
    .leftJoin(lot, eq(inventory.lotId, lot.id));

  const lotsBySku = new Map<number, SaleLot[]>();
  const stockBySku = new Map<number, number>();
  for (const r of inv) {
    // total stock counts every inventory row (accessories like glue have no lot)
    stockBySku.set(r.skuId, (stockBySku.get(r.skuId) ?? 0) + Number(r.onHand));
    if (!r.lotId) continue;
    const arr = lotsBySku.get(r.skuId) ?? [];
    arr.push({ id: r.lotId, lotCode: r.lotCode ?? "", caliber: r.caliber, onHand: Number(r.onHand) });
    lotsBySku.set(r.skuId, arr);
  }

  return rows.map((r) => {
    const lots = lotsBySku.get(r.skuId) ?? [];
    return {
      skuId: r.skuId,
      productId: r.productId,
      productName: r.productName ?? "",
      brandName: r.brandName ?? "",
      brandIsOwn: r.brandIsOwn,
      formatCode: r.formatCode,
      boxSqm: r.boxSqm ? Number(r.boxSqm) : null,
      sellUnit: r.sellUnit,
      sellUnitFa: r.sellUnitFa,
      unitPriceRial: r.unitPriceRial ?? 0,
      costRial: r.costRial ?? null,
      shenaseKala: r.shenaseKala,
      vatRate: r.vatRate ? Number(r.vatRate) : 0.1,
      totalBoxes: stockBySku.get(r.skuId) ?? 0,
      lots,
    };
  });
}

export async function getDashboard() {
  const db = await getDb();
  const items = await getSaleItems();
  const [{ customers }] = await db.select({ customers: sql<number>`count(*)::int` }).from(customer);
  const [{ invoices }] = await db.select({ invoices: sql<number>`count(*)::int` }).from(invoice);

  const brands = new Set(items.map((i) => i.brandName)).size;
  const totalBoxes = items.reduce((s, i) => s + i.totalBoxes, 0);
  const stockValueRial = items.reduce((s, i) => {
    const sqmPerBox = i.boxSqm ?? 1;
    return s + i.totalBoxes * sqmPerBox * i.unitPriceRial;
  }, 0);
  const lowStock = items.filter((i) => i.totalBoxes <= 10);

  return { products: items.length, brands, customers, invoices, totalBoxes, stockValueRial, lowStock };
}

export async function listCustomers() {
  const db = await getDb();
  return db.select().from(customer).orderBy(desc(customer.createdAt));
}

/** A/B/C grade from a customer's lifetime spend: A = top 20% of buyers, B = next 30%, C = the rest.
 *  Customers who never bought get no grade. */
function gradeBySpend(amounts: Map<number, number>): Map<number, "A" | "B" | "C"> {
  // Sort by spend desc; break ties by customer id so equal spenders always get the same grade.
  const ranked = [...amounts.entries()].filter(([, a]) => a > 0).sort((x, y) => y[1] - x[1] || x[0] - y[0]);
  const grades = new Map<number, "A" | "B" | "C">();
  ranked.forEach(([id], i) => {
    const p = i / ranked.length; // 0 for the top spender, so a lone/best buyer is always A
    grades.set(id, p <= 0.2 ? "A" : p <= 0.5 ? "B" : "C");
  });
  return grades;
}

/** Customers list enriched with lifetime spend, order count, last purchase and an A/B/C grade. */
export async function listCustomersWithStats() {
  const db = await getDb();
  const rows = await db.select().from(customer).orderBy(desc(customer.createdAt));
  const sums = await db
    .select({ customerId: invoice.customerId, amount: invoice.totalRial, at: invoice.createdAt })
    .from(invoice)
    .where(inArray(invoice.status, SOLD as unknown as string[]));
  const spend = new Map<number, number>();
  const orders = new Map<number, number>();
  const last = new Map<number, Date>();
  for (const s of sums) {
    if (!s.customerId) continue;
    spend.set(s.customerId, (spend.get(s.customerId) ?? 0) + s.amount);
    orders.set(s.customerId, (orders.get(s.customerId) ?? 0) + 1);
    if (!last.has(s.customerId) || s.at > last.get(s.customerId)!) last.set(s.customerId, s.at);
  }
  const grades = gradeBySpend(spend);
  return rows.map((c) => ({
    ...c,
    totalSpent: spend.get(c.id) ?? 0,
    orderCount: orders.get(c.id) ?? 0,
    lastPurchase: last.get(c.id) ?? null,
    grade: grades.get(c.id) ?? null,
  }));
}

/** Dashboard insight: the best customers (most spent) and the lapsed ones (bought before but have
 *  not returned for a while), so the shop gets a ready-made follow-up / win-back list. */
export async function getCustomerInsights() {
  const db = await getDb();
  const rows = await db
    .select({ customerId: invoice.customerId, amount: invoice.totalRial, at: invoice.createdAt })
    .from(invoice).where(inArray(invoice.status, SOLD as unknown as string[]));
  const names = await db
    .select({ id: customer.id, name: sql<string>`coalesce(first_name || ' ' || last_name, phone)`, phone: customer.phone })
    .from(customer);
  const nameOf = new Map(names.map((c) => [c.id, c.name]));

  const spend = new Map<number, number>(), orders = new Map<number, number>(), last = new Map<number, Date>();
  for (const r of rows) {
    if (!r.customerId) continue;
    spend.set(r.customerId, (spend.get(r.customerId) ?? 0) + r.amount);
    orders.set(r.customerId, (orders.get(r.customerId) ?? 0) + 1);
    if (!last.has(r.customerId) || r.at > last.get(r.customerId)!) last.set(r.customerId, r.at);
  }
  const entries = [...spend.keys()].map((id) => ({
    id, name: nameOf.get(id) ?? "-", spent: spend.get(id) ?? 0, orders: orders.get(id) ?? 0, lastPurchase: last.get(id) ?? null,
  }));

  const top = [...entries].sort((a, b) => b.spent - a.spent).slice(0, 6);
  const cutoff = Date.now() - 45 * 86400000; // bought before, but nothing in the last ~6 weeks
  const lapsed = entries
    .filter((e) => e.lastPurchase && e.lastPurchase.getTime() < cutoff)
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 6)
    .map((e) => ({ ...e, daysSince: Math.floor((Date.now() - e.lastPurchase!.getTime()) / 86400000) }));
  return { top, lapsed };
}

/** Everything the per-customer 360 page shows: profile + invoices + payments + reminders + SMS. */
export async function getCustomerDetail(id: number) {
  const db = await getDb();
  const [c] = await db.select().from(customer).where(eq(customer.id, id));
  if (!c) return null;

  const invoices = await db
    .select({ id: invoice.id, invoiceNo: invoice.invoiceNo, createdAt: invoice.createdAt, status: invoice.status, totalRial: invoice.totalRial, paidRial: invoice.paidRial })
    .from(invoice).where(eq(invoice.customerId, id)).orderBy(desc(invoice.createdAt));

  const payments = await db
    .select({ method: payment.method, amountRial: payment.amountRial, at: payment.receivedAt, invoiceId: payment.invoiceId })
    .from(payment).innerJoin(invoice, eq(payment.invoiceId, invoice.id))
    .where(eq(invoice.customerId, id)).orderBy(desc(payment.receivedAt));

  const reminders = await db
    .select({ id: event.id, kind: event.kind, title: event.title, jyear: event.jyear, jmonth: event.jmonth, jday: event.jday, status: event.status, amountRial: event.amountRial })
    .from(event).where(eq(event.customerId, id)).orderBy(desc(event.createdAt));

  const messages = await db
    .select({ id: messageLog.id, channel: messageLog.channel, kind: messageLog.kind, body: messageLog.body, status: messageLog.status, at: messageLog.at })
    .from(messageLog).where(eq(messageLog.customerId, id)).orderBy(desc(messageLog.at));

  const sold = invoices.filter((iv) => (SOLD as unknown as string[]).includes(iv.status));
  const stats = {
    totalSpent: sold.reduce((s, iv) => s + iv.totalRial, 0),
    orderCount: sold.length,
    lastPurchase: sold[0]?.createdAt ?? null,
    balanceRial: c.balanceRial,
  };
  return { customer: c, invoices, payments, reminders, messages, stats };
}

export async function listBrands() {
  const db = await getDb();
  return db.select().from(brand).orderBy(brand.name);
}
export async function listFormats() {
  const db = await getDb();
  return db.select().from(format).orderBy(format.code);
}
export async function listUoms() {
  const db = await getDb();
  return db.select().from(uom).orderBy(uom.id);
}

export async function listInvoices() {
  return getRecentInvoices(100);
}

export async function listSuppliersSimple() {
  const db = await getDb();
  return db.select({ id: supplier.id, name: supplier.name }).from(supplier).orderBy(supplier.name);
}

/** One product with its brand and the list of suppliers that stock it (each with their own name). */
export async function getProductDetail(productId: number) {
  const db = await getDb();
  const [p] = await db
    .select({
      id: product.id, name: product.nameFa, brandName: brand.nameFa, category: product.category,
      boxSqm: product.boxSqm, shenaseKala: product.shenaseKala,
      price: priceHistory.unitPriceRial, cost: priceHistory.costRial,
    })
    .from(product)
    .innerJoin(brand, eq(product.brandId, brand.id))
    .leftJoin(sku, eq(sku.productId, product.id))
    .leftJoin(priceHistory, and(eq(priceHistory.skuId, sku.id), isNull(priceHistory.effectiveTo)))
    .where(eq(product.id, productId));
  if (!p) return null;

  const suppliers = await db
    .select({
      id: productSupplier.id, supplierId: productSupplier.supplierId, supplierName: supplier.name,
      supplierProductName: productSupplier.supplierProductName, supplierSku: productSupplier.supplierSku,
      costRial: productSupplier.costRial, isPreferred: productSupplier.isPreferred,
    })
    .from(productSupplier)
    .innerJoin(supplier, eq(productSupplier.supplierId, supplier.id))
    .where(eq(productSupplier.productId, productId))
    .orderBy(desc(productSupplier.isPreferred), supplier.name);

  return { product: p, suppliers };
}

/** Map productId -> the name a given supplier uses for it (for that supplier's حواله). */
export async function getSupplierProductNames(supplierId: number, productIds: number[]) {
  const map = new Map<number, string>();
  if (!supplierId || productIds.length === 0) return map;
  const db = await getDb();
  const rows = await db
    .select({ productId: productSupplier.productId, name: productSupplier.supplierProductName })
    .from(productSupplier)
    .where(and(eq(productSupplier.supplierId, supplierId), inArray(productSupplier.productId, productIds)));
  for (const r of rows) if (r.name) map.set(r.productId, r.name);
  return map;
}

/** Products already under a brand, used to warn about duplicates when adding a new product. */
export async function listProductsByBrand(brandId: number) {
  const db = await getDb();
  return db.select({ id: product.id, name: product.nameFa }).from(product).where(eq(product.brandId, brandId)).orderBy(product.name);
}

/** Every brand with the products already registered under it, so the add-product form can warn
 *  "this brand already has X", so the user can add a supplier to an existing tile instead of
 *  accidentally creating a duplicate product. */
export async function listBrandsWithProducts() {
  const db = await getDb();
  const rows = await db
    .select({ brandId: brand.id, label: sql<string>`coalesce(${brand.nameFa}, ${brand.name})`, isOwn: brand.isOwnBrand, productId: product.id, productName: product.nameFa })
    .from(brand)
    .leftJoin(product, eq(product.brandId, brand.id))
    .orderBy(brand.name);
  const byId = new Map<number, { id: number; label: string; isOwn: boolean; products: { id: number; name: string }[] }>();
  for (const r of rows) {
    let b = byId.get(r.brandId);
    if (!b) { b = { id: r.brandId, label: r.label, isOwn: r.isOwn, products: [] }; byId.set(r.brandId, b); }
    if (r.productId) b.products.push({ id: r.productId, name: r.productName ?? "" });
  }
  return [...byId.values()];
}

export async function listUsers() {
  const db = await getDb();
  return db.select({
    id: appUser.id, username: appUser.username, displayName: appUser.displayName,
    role: appUser.role, isActive: appUser.isActive,
  }).from(appUser).orderBy(appUser.id);
}

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const [r] = await db.select({ value: setting.value }).from(setting).where(eq(setting.key, key));
  return r?.value ?? null;
}

/** All settings as a plain map (business name, targets, per-user dashboard prefs). */
export async function getSettingsMap(): Promise<Record<string, string>> {
  const db = await getDb();
  const rows = await db.select().from(setting);
  const m: Record<string, string> = {};
  for (const r of rows) if (r.value != null) m[r.key] = r.value;
  return m;
}

export type PrintTemplate = { docType: string; imageData: string | null; enabled: boolean; topMm: number; bottomMm: number };

/** The active letterhead/template for one document type (for the print page), or null. */
export async function getPrintTemplate(docType: string): Promise<PrintTemplate | null> {
  const db = await getDb();
  const [t] = await db
    .select({ docType: printTemplate.docType, imageData: printTemplate.imageData, enabled: printTemplate.enabled, topMm: printTemplate.topMm, bottomMm: printTemplate.bottomMm })
    .from(printTemplate).where(eq(printTemplate.docType, docType));
  return t ?? null;
}

/** All templates, for the settings page. */
export async function getPrintTemplates() {
  const db = await getDb();
  return db.select().from(printTemplate);
}

/** Full invoice for the receipt view. */
export async function getInvoiceDetail(id: number) {
  const db = await getDb();
  const [head] = await db
    .select({
      id: invoice.id, invoiceNo: invoice.invoiceNo, status: invoice.status,
      subtotalRial: invoice.subtotalRial, discountRial: invoice.discountRial,
      vatRial: invoice.vatRial, totalRial: invoice.totalRial, paidRial: invoice.paidRial, createdAt: invoice.createdAt,
      customerName: sql<string>`coalesce(c.first_name || ' ' || c.last_name, 'مشتری گذری')`,
      customerPhone: sql<string>`c.phone`,
      customerAddress: sql<string>`c.address_line`,
    })
    .from(invoice)
    .leftJoin(sql`customer c`, sql`c.id = ${invoice.customerId}`)
    .where(eq(invoice.id, id));
  if (!head) return null;

  const lines = await db
    .select({
      id: invoiceLine.id, productName: product.nameFa, brandName: brand.nameFa,
      skuId: invoiceLine.skuId, productId: product.id,
      lotCode: lot.lotCode, qty: invoiceLine.qty, unitName: uom.nameFa,
      boxesOrdered: invoiceLine.boxesOrdered, boxSqm: product.boxSqm, sqmOrdered: invoiceLine.sqmOrdered,
      unitPriceRial: invoiceLine.unitPriceRial, costRial: invoiceLine.costRial,
      discountRial: invoiceLine.discountRial, lineTotalRial: invoiceLine.lineTotalRial,
      formatCode: format.code,
    })
    .from(invoiceLine)
    .innerJoin(sku, eq(invoiceLine.skuId, sku.id))
    .innerJoin(product, eq(sku.productId, product.id))
    .innerJoin(brand, eq(product.brandId, brand.id))
    .innerJoin(uom, eq(invoiceLine.uomId, uom.id))
    .leftJoin(format, eq(product.formatId, format.id))
    .leftJoin(lot, eq(invoiceLine.lotId, lot.id))
    .where(eq(invoiceLine.invoiceId, id));

  const [tax] = await db
    .select({ taxid: invoiceTaxSubmission.taxid, status: invoiceTaxSubmission.submissionStatus })
    .from(invoiceTaxSubmission)
    .where(eq(invoiceTaxSubmission.invoiceId, id));

  const [pay] = await db.select({ method: payment.method }).from(payment).where(eq(payment.invoiceId, id));

  const [delivery] = await db
    .select({
      deliveryNo: deliveryNote.deliveryNo, supplierDeliveryNo: deliveryNote.supplierDeliveryNo,
      driverName: deliveryNote.driverName,
      carrierCompany: deliveryNote.carrierCompany, driverPhone: deliveryNote.driverPhone, vehiclePlate: deliveryNote.vehiclePlate,
      status: deliveryNote.status, supplierId: deliveryNote.supplierId, supplierName: sql<string>`s.name`,
    })
    .from(deliveryNote)
    .leftJoin(sql`supplier s`, sql`s.id = ${deliveryNote.supplierId}`)
    .where(eq(deliveryNote.invoiceId, id));

  return { head, lines, tax: tax ?? null, payment: pay ?? null, delivery: delivery ?? null };
}

const SOLD = ["confirmed_paid", "confirmed_deposit", "delivered"] as const;

/** Everything the owner reports page needs: monthly trends, brand sales, top customers, profit. */
export async function getReportData(range?: { from: Date; to: Date }) {
  const db = await getDb();

  // Restrict to SOLD invoices, optionally within a Jalali date range chosen on the page.
  const soldIn = (col: typeof invoice.createdAt) => range
    ? and(inArray(invoice.status, SOLD as unknown as string[]), gte(col, range.from), lte(col, range.to))
    : inArray(invoice.status, SOLD as unknown as string[]);

  const invs = await db
    .select({ id: invoice.id, total: invoice.totalRial, createdAt: invoice.createdAt, customerId: invoice.customerId })
    .from(invoice).where(soldIn(invoice.createdAt));

  const lns = await db
    .select({ date: invoice.createdAt, qty: invoiceLine.qty, cost: invoiceLine.costRial, net: invoiceLine.lineTotalRial, brand: brand.nameFa })
    .from(invoiceLine)
    .innerJoin(invoice, eq(invoiceLine.invoiceId, invoice.id))
    .innerJoin(sku, eq(invoiceLine.skuId, sku.id))
    .innerJoin(product, eq(sku.productId, product.id))
    .innerJoin(brand, eq(product.brandId, brand.id))
    .where(soldIn(invoice.createdAt));

  const custs = await db
    .select({ id: customer.id, name: sql<string>`coalesce(first_name || ' ' || last_name, phone)`, phone: customer.phone })
    .from(customer);
  const custName = new Map(custs.map((c) => [c.id, c.name]));

  const lineProfit = (qty: unknown, cost: number | null, net: number) => net - Math.round(Number(qty) * (cost ?? 0));

  // monthly buckets
  type M = { key: string; label: string; order: number; sales: number; amount: number; profit: number; cust: Set<number> };
  const months = new Map<string, M>();
  const bucket = (d: Date) => {
    const { key, label } = jKey(d);
    let m = months.get(key);
    if (!m) { m = { key, label, order: d.getTime(), sales: 0, amount: 0, profit: 0, cust: new Set() }; months.set(key, m); }
    return m;
  };
  for (const iv of invs) { const m = bucket(iv.createdAt); m.sales++; m.amount += iv.total; if (iv.customerId) m.cust.add(iv.customerId); }
  for (const l of lns) bucket(l.date).profit += lineProfit(l.qty, l.cost, l.net);
  // All months in an explicit range; otherwise the most recent 8 for the default dashboard.
  const sortedMonths = [...months.values()].sort((a, b) => a.order - b.order);
  const monthly = (range ? sortedMonths : sortedMonths.slice(-8))
    .map((m) => ({ key: m.key, label: m.label, sales: m.sales, amount: m.amount, profit: m.profit, activeCustomers: m.cust.size }));

  // by brand
  const bmap = new Map<string, { brand: string; amount: number; profit: number; qty: number }>();
  for (const l of lns) {
    const bn = l.brand ?? "-";
    const b = bmap.get(bn) ?? { brand: bn, amount: 0, profit: 0, qty: 0 };
    b.amount += l.net; b.profit += lineProfit(l.qty, l.cost, l.net); b.qty += Number(l.qty);
    bmap.set(bn, b);
  }
  const brands = [...bmap.values()].sort((a, b) => b.amount - a.amount);

  // top customers (rank by amount, with order count)
  const cmap = new Map<number, { id: number; orders: number; amount: number }>();
  for (const iv of invs) {
    if (!iv.customerId) continue;
    const c = cmap.get(iv.customerId) ?? { id: iv.customerId, orders: 0, amount: 0 };
    c.orders++; c.amount += iv.total; cmap.set(iv.customerId, c);
  }
  const topCustomers = [...cmap.values()].sort((a, b) => b.amount - a.amount).slice(0, 8)
    .map((c, i) => ({ rank: i + 1, name: custName.get(c.id) ?? "-", orders: c.orders, amount: c.amount }));

  const totalProfit = lns.reduce((s, l) => s + lineProfit(l.qty, l.cost, l.net), 0);
  const last = monthly[monthly.length - 1], prev = monthly[monthly.length - 2];
  const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : 0);
  const kpis = {
    sales: invs.length,
    amount: invs.reduce((s, i) => s + i.total, 0),
    profit: totalProfit,
    customers: new Set(invs.map((i) => i.customerId).filter(Boolean)).size,
    amountDelta: last && prev ? pct(last.amount, prev.amount) : 0,
    profitDelta: last && prev ? pct(last.profit, prev.profit) : 0,
  };

  return { kpis, monthly, brands, topCustomers };
}

/** Live sales board: total vs target + per-employee breakdown, for a day or the current month. */
export async function getSalesBoard(period: "day" | "month") {
  const db = await getDb();
  const now = new Date();
  const ty = Number(jmonth(now, "yyyy")), tm = Number(jmonth(now, "M")), td = Number(jmonth(now, "d"));

  const invs = await db
    .select({ total: invoice.totalRial, createdAt: invoice.createdAt, sp: invoice.salespersonId })
    .from(invoice).where(inArray(invoice.status, SOLD as unknown as string[]));
  const users = await db.select({ id: appUser.id, name: appUser.displayName }).from(appUser);
  const uname = new Map(users.map((u) => [u.id, u.name]));

  const inPeriod = (d: Date) => {
    const y = Number(jmonth(d, "yyyy")), m = Number(jmonth(d, "M")), dd = Number(jmonth(d, "d"));
    return period === "day" ? y === ty && m === tm && dd === td : y === ty && m === tm;
  };
  const rows = invs.filter((i) => inPeriod(i.createdAt));
  const total = rows.reduce((s, i) => s + i.total, 0);

  const targetKey = period === "day" ? "daily_target_rial" : "monthly_target_rial";
  const [t] = await db.select({ value: setting.value }).from(setting).where(eq(setting.key, targetKey));
  const target = t?.value ? Number(t.value) : 0;

  const map = new Map<number, { id: number; name: string; count: number; amount: number }>();
  for (const i of rows) {
    if (!i.sp) continue;
    const e = map.get(i.sp) ?? { id: i.sp, name: uname.get(i.sp) ?? "-", count: 0, amount: 0 };
    e.count++; e.amount += i.total; map.set(i.sp, e);
  }
  const sellers = [...map.values()].sort((a, b) => b.amount - a.amount);

  return {
    period, total, count: rows.length, target,
    progress: target ? Math.min(100, Math.round((total / target) * 100)) : 0,
    sellers,
  };
}

export async function getSupplierData() {
  const db = await getDb();
  const sups = await db.select().from(supplier).orderBy(supplier.name);
  const ledger = await db.select({ supplierId: supplierLedger.supplierId, delta: supplierLedger.deltaRial }).from(supplierLedger);
  const prods = await db.select({ supplierId: product.supplierId }).from(product);
  const bal = new Map<number, number>(), pc = new Map<number, number>();
  for (const l of ledger) bal.set(l.supplierId, (bal.get(l.supplierId) ?? 0) + l.delta);
  for (const p of prods) if (p.supplierId) pc.set(p.supplierId, (pc.get(p.supplierId) ?? 0) + 1);
  return sups.map((s) => ({ id: s.id, name: s.name, phone: s.phone, leadTimeDays: s.leadTimeDays, paymentTermDays: s.paymentTermDays, products: pc.get(s.id) ?? 0, balance: bal.get(s.id) ?? 0 }));
}

/**
 * Money owed to suppliers, bucketed by when it falls due. Payments are applied to the oldest
 * purchases first (FIFO), so each supplier's remaining purchases land in: overdue, due this Jalali
 * month, or later. Drives the owner/accountant "حساب تأمین‌کنندگان" page.
 */
export async function getSupplierPayables() {
  const db = await getDb();
  const sups = await db.select().from(supplier).orderBy(supplier.name);
  const rows = await db.select().from(supplierLedger);
  const def = Number(await getSetting("default_payment_term_days")) || 30;

  const now = new Date();
  const jy = Number(jmonth(now, "yyyy")), jm = Number(jmonth(now, "M"));
  const monthEnd = newDate(jy, jm - 1, getDaysInMonth(newDate(jy, jm - 1, 1)));

  const bySup = new Map<number, typeof rows>();
  for (const r of rows) { const a = bySup.get(r.supplierId) ?? []; a.push(r); bySup.set(r.supplierId, a); }

  const out = sups.map((s) => {
    const list = bySup.get(s.id) ?? [];
    // FIFO: pay down the oldest-due purchases first with the available payment pool.
    const purchases = list.filter((r) => r.kind === "purchase")
      .map((r) => ({ amount: r.deltaRial, due: r.dueAt as Date | null }))
      .sort((a, b) => (a.due?.getTime() ?? Infinity) - (b.due?.getTime() ?? Infinity));
    let pool = list.filter((r) => r.kind !== "purchase").reduce((acc, r) => acc - r.deltaRial, 0); // payments are negative deltas, so this flips to a positive pool
    let overdue = 0, dueThisMonth = 0, later = 0; let nextDue: Date | null = null;
    for (const p of purchases) {
      let rem = p.amount;
      if (pool > 0) { const used = Math.min(pool, rem); pool -= used; rem -= used; }
      if (rem <= 0) continue;
      if (p.due && p.due < now) overdue += rem;
      else if (p.due && p.due <= monthEnd) dueThisMonth += rem;
      else later += rem;
      if (p.due && (!nextDue || p.due < nextDue)) nextDue = p.due;
    }
    const owed = overdue + dueThisMonth + later;
    return {
      id: s.id, name: s.name, phone: s.phone,
      termDays: s.paymentTermDays ?? def, usesDefault: s.paymentTermDays == null,
      owed, overdue, dueThisMonth, later, nextDue,
    };
  });

  const totals = out.reduce((a, r) => ({ owed: a.owed + r.owed, overdue: a.overdue + r.overdue, dueThisMonth: a.dueThisMonth + r.dueThisMonth }),
    { owed: 0, overdue: 0, dueThisMonth: 0 });
  return { rows: out, totals, defaultTermDays: def, monthLabel: `${JM[jm - 1]} ${jy}` };
}

export async function getSupplierDetail(id: number) {
  const db = await getDb();
  const [s] = await db.select().from(supplier).where(eq(supplier.id, id));
  if (!s) return null;
  const ledger = await db.select().from(supplierLedger).where(eq(supplierLedger.supplierId, id)).orderBy(desc(supplierLedger.at));
  const balance = ledger.reduce((a, l) => a + l.deltaRial, 0);
  const products = await db.select({ id: product.id, name: product.nameFa, brand: brand.nameFa })
    .from(product).innerJoin(brand, eq(product.brandId, brand.id)).where(eq(product.supplierId, id));
  return { supplier: s, ledger, balance, products };
}

/** Persian-calendar data for the home page: this month's grid + events + upcoming reminders. */
export async function getAgenda() {
  const db = await getDb();
  const now = new Date();
  const jy = Number(jmonth(now, "yyyy")), jm = Number(jmonth(now, "M")), jd = Number(jmonth(now, "d"));

  const rows = await db
    .select({
      id: event.id, kind: event.kind, title: event.title, jyear: event.jyear, jmonth: event.jmonth,
      jday: event.jday, amountRial: event.amountRial, status: event.status,
      customerName: sql<string>`coalesce(c.first_name || ' ' || c.last_name, '')`,
    })
    .from(event)
    .leftJoin(sql`customer c`, sql`c.id = ${event.customerId}`);

  const byDay = new Map<number, AgendaItem[]>();
  for (const e of rows as AgendaItem[]) {
    if (e.jyear === jy && e.jmonth === jm) {
      const a = byDay.get(e.jday) ?? [];
      a.push(e); byDay.set(e.jday, a);
    }
  }

  const first = newDate(jy, jm - 1, 1);
  const daysInMonth = getDaysInMonth(first);
  const firstCol = (getDay(first) + 1) % 7; // Persian week starts Saturday

  const ord = (e: AgendaItem) => e.jyear * 10000 + e.jmonth * 100 + e.jday;
  const todayOrd = jy * 10000 + jm * 100 + jd;
  const upcoming = (rows as AgendaItem[])
    .filter((e) => e.status !== "done" && ord(e) >= todayOrd)
    .sort((a, b) => ord(a) - ord(b)).slice(0, 8);

  return { jy, jm, jd, monthLabel: `${JM[jm - 1]} ${jy}`, daysInMonth, firstCol, byDay, upcoming };
}

export async function getBirthdays() {
  const db = await getDb();
  const now = new Date();
  const tm = Number(jmonth(now, "M")), td = Number(jmonth(now, "d")), ty = Number(jmonth(now, "yyyy"));

  const rows = await db.select({
    id: customer.id, first: customer.firstName, last: customer.lastName, phone: customer.phone,
    jy: customer.birthJYear, jm: customer.birthJMonth, jd: customer.birthJDay,
  }).from(customer);

  const logs = await db.select({ customerId: messageLog.customerId, at: messageLog.at })
    .from(messageLog).where(eq(messageLog.kind, "birthday"));
  const sent = new Set<number>();
  for (const l of logs) if (now.getTime() - new Date(l.at).getTime() < 330 * 86400000) sent.add(l.customerId);

  const withB = rows.filter((r) => r.jm && r.jd).map((r) => ({
    id: r.id, name: [r.first, r.last].filter(Boolean).join(" ") || r.phone, phone: r.phone,
    jm: r.jm!, jd: r.jd!, age: r.jy ? ty - r.jy : null,
    isToday: r.jm === tm && r.jd === td, sent: sent.has(r.id),
  }));

  const today = withB.filter((b) => b.isToday);
  const month = withB.filter((b) => b.jm === tm).sort((a, b) => a.jd - b.jd);
  return { today, month, todayLabel: `${ty}/${String(tm).padStart(2, "0")}/${String(td).padStart(2, "0")}` };
}

export async function getRecentInvoices(limit = 10) {
  const db = await getDb();
  return db
    .select({
      id: invoice.id,
      invoiceNo: invoice.invoiceNo,
      status: invoice.status,
      totalRial: invoice.totalRial,
      createdAt: invoice.createdAt,
      customerName: sql<string>`coalesce(c.first_name || ' ' || c.last_name, 'مشتری گذری')`,
    })
    .from(invoice)
    .leftJoin(sql`customer c`, sql`c.id = ${invoice.customerId}`)
    .orderBy(desc(invoice.createdAt))
    .limit(limit);
}
