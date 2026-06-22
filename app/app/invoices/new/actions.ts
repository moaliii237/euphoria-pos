"use server";

import { and, eq, gte, inArray, isNull, sql, max } from "drizzle-orm";
import { randomUUID } from "crypto";
import { getDb } from "@/db";
import {
  invoice, invoiceLine, payment, priceHistory, product, sku, uom, customer,
  invoiceTaxSubmission, inventory, deliveryNote, supplier, supplierLedger, setting,
} from "@/db/schema";
import { computeLine, sqmToBoxes } from "@/lib/tile";
import { getMoadian, type MoadianInvoice } from "@/lib/moadian";
import { parseJalali, jalaliTodayParts } from "@/lib/date";
import { digitsFaToEn } from "@/lib/digits";
import { requireArea } from "@/lib/auth";
import { broadcast } from "@/lib/live";

export interface DraftLine {
  skuId: number;
  lotId: number | null;
  qty: number;          // in the sell unit (sqm for tile)
  sqmToCover: number | null;
  wastePct: number | null;
  boxes: number | null;
  discountPct: number;
}

export interface SaveResult {
  ok: boolean;
  id?: number;
  invoiceNo?: string;
  taxid?: string | null;
  taxStatus?: string;
  message?: string;
}

/**
 * Save a sale.
 *
 * Hard rules this function enforces (so the front end can never be tricked into a bad sale):
 *  - prices, costs, item codes and VAT are re-read from the DB, never trusted from the client;
 *  - tile quantities are re-rounded to whole boxes on the server from the box size in the DB;
 *  - the whole write (header + lines + stock + payment + delivery note) is ONE transaction, so a
 *    crash half-way can never leave a half-saved invoice or a wrong inventory count;
 *  - stock decrements are guarded so they can never push a count below zero;
 *  - the fiscal (Moadian) call is made AFTER the sale is committed, so the network can never hold
 *    a database transaction open.
 */
export async function saveInvoice(input: {
  customerId: number | null;
  paymentMethod: string;
  lines: DraftLine[];
  delivery?: { supplierId: number | null; supplierDeliveryNo: string; driverName: string; carrierCompany?: string; driverPhone?: string; vehiclePlate?: string };
  newCustomer?: { firstName: string; lastName: string; phone: string; address: string; birthJalali: string };
}): Promise<SaveResult> {
  const me = await requireArea("sales"); // only roles allowed to sell may save an invoice
  const db = await getDb();
  if (input.lines.length === 0) return { ok: false, message: "فاکتور خالی است" };

  const method = input.paymentMethod;
  const isCredit = method === "credit"; // نسیه: nothing is received now, it becomes a receivable

  // Re-read authoritative product data for every line in a single query (price, cost, codes, box size).
  const skuIds = [...new Set(input.lines.map((l) => l.skuId))];
  const infoRows = await db
    .select({
      skuId: sku.id,
      shenaseKala: product.shenaseKala,
      vatRate: product.moadianVatRate,
      sellUomId: product.sellInUomId,
      boxSqm: product.boxSqm,
      muCode: uom.moadianCode,
      nameFa: product.nameFa,
      name: product.name,
      price: priceHistory.unitPriceRial,
      cost: priceHistory.costRial,
      supplierId: product.supplierId,
      supplierTermDays: supplier.paymentTermDays,
    })
    .from(sku)
    .innerJoin(product, eq(sku.productId, product.id))
    .innerJoin(uom, eq(product.sellInUomId, uom.id))
    .leftJoin(supplier, eq(product.supplierId, supplier.id))
    .leftJoin(priceHistory, and(eq(priceHistory.skuId, sku.id), isNull(priceHistory.effectiveTo)))
    .where(inArray(sku.id, skuIds));
  const infoBySku = new Map(infoRows.map((r) => [r.skuId, r]));

  // Build each line on the server. Quantities, boxes and money are all computed here, not trusted.
  type BuiltLine = {
    dl: DraftLine; info: (typeof infoRows)[number]; vat: number; discountPct: number;
    qty: number; boxes: number | null; sqmOrdered: number | null; totals: ReturnType<typeof computeLine>;
  };
  const built: BuiltLine[] = [];
  for (const dl of input.lines) {
    const info = infoBySku.get(dl.skuId);
    if (!info || info.price == null) return { ok: false, message: `قیمت کالا یافت نشد (sku ${dl.skuId})` };

    // For tile, round the area up to whole boxes here (you cannot sell half a box). The client
    // figure is only a hint; the box size comes from the DB.
    const boxSqm = info.boxSqm != null ? Number(info.boxSqm) : 0;
    let qty: number;
    let boxes: number | null;
    let sqmOrdered: number | null;
    if (dl.sqmToCover != null && boxSqm > 0) {
      const waste = dl.wastePct != null ? Math.max(0, dl.wastePct) : 0;
      const r = sqmToBoxes(dl.sqmToCover, waste, boxSqm);
      qty = r.sqmOrdered; boxes = r.boxes; sqmOrdered = r.sqmOrdered;
    } else {
      qty = Math.max(0, dl.qty); boxes = null; sqmOrdered = qty;
    }
    if (!(qty > 0)) return { ok: false, message: "مقدار کالا نامعتبر است" };

    const discountPct = Math.min(100, Math.max(0, dl.discountPct || 0)); // never below 0 or above 100
    const vat = info.vatRate ? Number(info.vatRate) : 0.1;
    const totals = computeLine({ qty, unitPriceRial: info.price, discountPct, vatRate: vat });
    built.push({ dl, info, vat, discountPct, qty, boxes, sqmOrdered, totals });
  }

  const subtotal = built.reduce((s, b) => s + b.totals.gross, 0);
  const discount = built.reduce((s, b) => s + b.totals.discount, 0);
  const vatTotal = built.reduce((s, b) => s + b.totals.vat, 0);
  const total = built.reduce((s, b) => s + b.totals.total, 0);

  // Inline new customer (with optional date of birth) created right from the invoice.
  let customerId = input.customerId;
  const nc = input.newCustomer;
  if (nc && nc.phone.trim()) {
    const phone = digitsFaToEn(nc.phone).trim();
    const birth = parseJalali(nc.birthJalali ?? "");
    await db.insert(customer).values({
      phone, firstName: nc.firstName?.trim() || null, lastName: nc.lastName?.trim() || null,
      addressLine: nc.address?.trim() || null,
      birthJYear: birth?.jy ?? null, birthJMonth: birth?.jm ?? null, birthJDay: birth?.jd ?? null,
    }).onConflictDoNothing();
    const [c] = await db.select({ id: customer.id }).from(customer).where(eq(customer.phone, phone));
    if (c) customerId = c.id;
  }

  // A credit sale must be tied to a customer to carry the receivable.
  if (isCredit && !customerId) return { ok: false, message: "فروش نسیه باید برای یک مشتری ثبت شود" };

  // Buyer identity decides B2B (inty 1) vs B2C (inty 2) for Moadian.
  let buyer: MoadianInvoice["buyer"];
  let inty: 1 | 2 = 2;
  if (customerId) {
    const [c] = await db.select().from(customer).where(eq(customer.id, customerId));
    if (c && (c.economicCode || c.nationalId)) {
      inty = 1;
      buyer = { economicCode: c.economicCode ?? undefined, nationalId: c.nationalId ?? undefined, postalCode: c.postalCode ?? undefined };
    }
  }

  const clientRef = randomUUID();                              // idempotency key, unique per attempt
  const status = isCredit ? "confirmed_deposit" : "confirmed_paid";
  const paid = isCredit ? 0 : total;

  // The Jalali year drives the per-year serial; the default term covers suppliers with none set.
  const jy = jalaliTodayParts().jy;
  const [defTermRow] = await db.select({ value: setting.value }).from(setting).where(eq(setting.key, "default_payment_term_days"));
  const defaultTermDays = Number(defTermRow?.value) || 30;

  // Everything that must commit together lives in ONE transaction.
  let invId = 0;
  let invoiceNo = "";
  try {
    const result = await db.transaction(async (tx) => {
      // Insert the header with a temporary unique number, then derive the human number from the
      // row id. This avoids count(*) (which races and can reuse a number under concurrency).
      const tmpNo = `TMP-${clientRef.slice(0, 12)}`;
      const [inv] = await tx.insert(invoice).values({
        invoiceNo: tmpNo, customerId, salespersonId: me.uid, status,
        subtotalRial: subtotal, discountRial: discount, vatRate: String(built[0].vat),
        vatRial: vatTotal, totalRial: total, paidRial: paid,
        moadianInty: inty, moadianInp: 1, moadianIns: 1, moadianSetm: 1, confirmedAt: new Date(),
      }).returning({ id: invoice.id });
      // Human number, reset per Jalali year: "{year}-{seq:07}". max+1 inside the txn is safe because
      // PGlite is single-process (one writer), so two sales can never grab the same number.
      const [mx] = await tx.select({ m: max(invoice.serialNo) }).from(invoice).where(eq(invoice.serialYear, jy));
      const seq = (mx?.m ?? 0) + 1;
      const no = `${jy}-${String(seq).padStart(7, "0")}`;
      await tx.update(invoice).set({ invoiceNo: no, serialYear: jy, serialNo: seq }).where(eq(invoice.id, inv.id));

      for (const b of built) {
        await tx.insert(invoiceLine).values({
          invoiceId: inv.id, skuId: b.dl.skuId, lotId: b.dl.lotId, uomId: b.info.sellUomId,
          qty: String(b.qty),
          sqmToCover: b.dl.sqmToCover != null ? String(b.dl.sqmToCover) : null,
          wastePct: b.dl.wastePct != null ? String(b.dl.wastePct) : null,
          sqmOrdered: b.sqmOrdered != null ? String(b.sqmOrdered) : null,
          boxesOrdered: b.boxes,
          unitPriceRial: b.info.price!, costRial: b.info.cost ?? null,
          discountPct: String(b.discountPct), discountRial: b.totals.discount,
          vatRate: String(b.vat), vatRial: b.totals.vat, lineTotalRial: b.totals.net,
        });

        // Guarded stock decrement: only against a row that actually has enough, so inventory can
        // never go negative. Untracked items (e.g. installation service) have no rows, so skipped.
        const dec = b.boxes ?? b.qty;
        const matchWhere = b.dl.lotId
          ? and(eq(inventory.skuId, b.dl.skuId), eq(inventory.lotId, b.dl.lotId))
          : eq(inventory.skuId, b.dl.skuId);
        const rows = await tx.select({ id: inventory.id, qty: inventory.qtyOnHand }).from(inventory).where(matchWhere);
        if (rows.length) {
          const enough = rows.find((r) => Number(r.qty) >= dec);
          if (!enough) throw new Error(`موجودی کافی نیست: ${b.info.nameFa || b.info.name}`);
          await tx.update(inventory)
            .set({ qtyOnHand: sql`${inventory.qtyOnHand} - ${dec}` })
            .where(and(eq(inventory.id, enough.id), gte(inventory.qtyOnHand, String(dec))));
        }
      }

      // Money. A credit sale receives nothing now and raises the customer's balance instead.
      if (isCredit) {
        await tx.update(customer)
          .set({ balanceRial: sql`${customer.balanceRial} + ${total}` })
          .where(eq(customer.id, customerId!));
      } else {
        await tx.insert(payment).values({ invoiceId: inv.id, method, amountRial: total });
      }

      // Supplier warehouse release note (حواله). We give it OUR own serial "{year}-{seq:07}" and
      // record the supplier's own havale number separately. Created whenever any detail is given.
      const d = input.delivery;
      const carrier = d?.carrierCompany?.trim() || "";
      const driver = d?.driverName?.trim() || "";
      const plate = d?.vehiclePlate?.trim() || "";
      const phone = d?.driverPhone?.trim() || "";
      const supHavale = d?.supplierDeliveryNo?.trim() || "";
      if (d && (d.supplierId || supHavale || carrier || driver || plate || phone)) {
        const [hmx] = await tx.select({ m: max(deliveryNote.serialNo) }).from(deliveryNote).where(eq(deliveryNote.serialYear, jy));
        const hseq = (hmx?.m ?? 0) + 1;
        await tx.insert(deliveryNote).values({
          invoiceId: inv.id, supplierId: d.supplierId,
          deliveryNo: `${jy}-${String(hseq).padStart(7, "0")}`,
          serialYear: jy, serialNo: hseq,
          supplierDeliveryNo: supHavale || null,
          driverName: driver || null, carrierCompany: carrier || null,
          driverPhone: phone || null, vehiclePlate: plate || null,
        });
      }

      // Record what we now owe each supplier for these goods, with a due date from their payment
      // terms, so the owner/accountant see the month-end payable per supplier.
      const purchaseBySupplier = new Map<number, { cost: number; term: number }>();
      for (const b of built) {
        const sid = b.info.supplierId;
        if (!sid || b.info.cost == null) continue;
        const cost = Math.round(Number(b.info.cost) * b.qty);
        if (cost <= 0) continue;
        const term = b.info.supplierTermDays ?? defaultTermDays;
        const cur = purchaseBySupplier.get(sid) ?? { cost: 0, term };
        cur.cost += cost; purchaseBySupplier.set(sid, cur);
      }
      const purchaseAt = new Date();
      for (const [sid, info] of purchaseBySupplier) {
        await tx.insert(supplierLedger).values({
          supplierId: sid, kind: "purchase", deltaRial: info.cost, invoiceId: inv.id,
          dueAt: new Date(purchaseAt.getTime() + info.term * 86400000),
          note: `خرید بابت فاکتور ${no}`,
        });
      }

      return { id: inv.id, no };
    });
    invId = result.id;
    invoiceNo = result.no;
  } catch (err) {
    return { ok: false, message: (err as Error).message || "ثبت فاکتور ناموفق بود" };
  }

  // Fiscal submission runs AFTER the sale is safely committed. Each line carries the full money
  // breakdown Moadian reconciles (gross, discount, net, VAT, line total) plus invoice-level sums.
  const lines = built.map((b) => {
    const prdis = b.totals.gross, dis = b.totals.discount, adis = b.totals.net, vam = b.totals.vat;
    return {
      sstid: b.info.shenaseKala ?? "0000000000000",
      description: b.info.nameFa || b.info.name || "",
      am: b.qty, mu: b.info.muCode ?? "1645", fee: b.info.price!,
      prdis, dis, adis, vra: Math.round(b.vat * 100), vam, tsstam: adis + vam,
    };
  });
  const moadianInvoice: MoadianInvoice = {
    clientRef, inty, inp: 1, ins: 1, indatim: Date.now(),
    sellerEconomicCode: process.env.MOADIAN_ECONOMIC_CODE || "000000000000",
    buyer, lines,
    tprdis: subtotal, tdis: discount, tadis: subtotal - discount, tvam: vatTotal, tbill: total,
  };
  const res = await getMoadian().submitInvoice(moadianInvoice);

  const [sub] = await db.insert(invoiceTaxSubmission).values({
    invoiceId: invId, submissionStatus: res.status === "accepted" ? "accepted" : res.status,
    taxReferenceCode: res.referenceNumber, taxid: res.taxid, fiscalInvoiceUid: clientRef,
    rejectCode: res.rejectCode, submittedAt: new Date(), attempts: 1,
  }).returning({ id: invoiceTaxSubmission.id });
  await db.update(invoice).set({ taxSubmissionId: sub.id }).where(eq(invoice.id, invId));

  // Tell the shop's other computers a sale happened, so their dashboards/lists update by themselves.
  broadcast(["invoices", "stock", "dashboard", "salesboard", "customers"]);

  return { ok: true, id: invId, invoiceNo, taxid: res.taxid, taxStatus: res.status, message: res.message };
}
