"use server";

import { and, eq, max, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { invoice, invoiceLine, payment, deliveryNote, supplierLedger, inventory, customer } from "@/db/schema";
import { requireArea } from "@/lib/auth";
import { jalaliTodayParts } from "@/lib/date";
import { broadcast } from "@/lib/live";

const numId = (v: FormDataEntryValue | null) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
const str = (v: FormDataEntryValue | null) => { const t = v == null ? "" : String(v).trim(); return t || null; };

// Edit the حواله / transport details of an existing sale (supplier, supplier's havale number,
// carrier, driver, plate). Does NOT touch stock or money. If the sale had no حواله yet, one is
// created with the next havale serial.
export async function updateDelivery(formData: FormData) {
  await requireArea("sales");
  const invoiceId = Number(formData.get("invoiceId"));
  if (!invoiceId) return;
  const db = await getDb();
  const fields = {
    supplierId: numId(formData.get("supplierId")),
    supplierDeliveryNo: str(formData.get("supplierDeliveryNo")),
    carrierCompany: str(formData.get("carrierCompany")),
    driverName: str(formData.get("driverName")),
    driverPhone: str(formData.get("driverPhone")),
    vehiclePlate: str(formData.get("vehiclePlate")),
  };
  const [existing] = await db.select({ id: deliveryNote.id }).from(deliveryNote).where(eq(deliveryNote.invoiceId, invoiceId));
  if (existing) {
    await db.update(deliveryNote).set(fields).where(eq(deliveryNote.id, existing.id));
  } else {
    const jy = jalaliTodayParts().jy;
    const [hmx] = await db.select({ m: max(deliveryNote.serialNo) }).from(deliveryNote).where(eq(deliveryNote.serialYear, jy));
    const hseq = (hmx?.m ?? 0) + 1;
    await db.insert(deliveryNote).values({ invoiceId, deliveryNo: `${jy}-${String(hseq).padStart(7, "0")}`, serialYear: jy, serialNo: hseq, ...fields });
  }
  broadcast(["invoices"]);
  revalidatePath(`/invoices/${invoiceId}`);
  redirect(`/invoices/${invoiceId}/delivery`);
}

// Void a sale and fully reverse it: return the goods to stock, undo the customer's credit balance,
// remove its payment, its supplier payable, and its حواله. The invoice row is KEPT (status=voided)
// so the number stays in the audit trail and is never reused. Owner / accountant only.
export async function voidInvoice(formData: FormData) {
  await requireArea("reports");
  const invoiceId = Number(formData.get("invoiceId"));
  if (!invoiceId) return;
  const db = await getDb();
  const [inv] = await db.select().from(invoice).where(eq(invoice.id, invoiceId));
  if (!inv || inv.status === "voided") redirect("/invoices");

  await db.transaction(async (tx) => {
    const lines = await tx.select().from(invoiceLine).where(eq(invoiceLine.invoiceId, invoiceId));
    for (const l of lines) {
      const dec = l.boxesOrdered ?? Number(l.qty);
      if (!(dec > 0)) continue;
      const match = l.lotId
        ? await tx.select({ id: inventory.id }).from(inventory).where(and(eq(inventory.skuId, l.skuId), eq(inventory.lotId, l.lotId)))
        : await tx.select({ id: inventory.id }).from(inventory).where(eq(inventory.skuId, l.skuId));
      if (match[0]) await tx.update(inventory).set({ qtyOnHand: sql`${inventory.qtyOnHand} + ${dec}` }).where(eq(inventory.id, match[0].id));
    }
    if (inv.status === "confirmed_deposit" && inv.customerId) {
      await tx.update(customer).set({ balanceRial: sql`${customer.balanceRial} - ${inv.totalRial}` }).where(eq(customer.id, inv.customerId));
    }
    await tx.delete(payment).where(eq(payment.invoiceId, invoiceId));
    await tx.delete(supplierLedger).where(and(eq(supplierLedger.invoiceId, invoiceId), eq(supplierLedger.kind, "purchase")));
    await tx.delete(deliveryNote).where(eq(deliveryNote.invoiceId, invoiceId));
    await tx.delete(invoiceLine).where(eq(invoiceLine.invoiceId, invoiceId));
    await tx.update(invoice).set({ status: "voided" }).where(eq(invoice.id, invoiceId));
  });

  broadcast(["invoices", "stock", "dashboard", "salesboard", "customers"]);
  redirect("/invoices");
}
