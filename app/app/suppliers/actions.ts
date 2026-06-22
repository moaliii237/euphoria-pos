"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { supplier, supplierLedger, product, productSupplier, deliveryNote } from "@/db/schema";
import { digitsFaToEn, parseNumber } from "@/lib/digits";
import { requireArea } from "@/lib/auth";

const str = (v: FormDataEntryValue | null) => { const t = v == null ? "" : digitsFaToEn(String(v)).trim(); return t === "" ? null : t; };
const num = (v: FormDataEntryValue | null) => { const n = parseNumber(String(v ?? "")); return Number.isFinite(n) ? n : 0; };

export async function addSupplier(formData: FormData) {
  await requireArea("suppliers");
  const name = str(formData.get("name"));
  if (!name) redirect("/suppliers/new?error=name");
  const db = await getDb();
  await db.insert(supplier).values({
    name: name!, phone: str(formData.get("phone")), leadTimeDays: num(formData.get("leadTimeDays")) || null,
  });
  revalidatePath("/suppliers");
  redirect("/suppliers");
}

/** Record a purchase (we owe more) or a payment (we paid). Adjustable each time. */
export async function addLedgerEntry(formData: FormData) {
  await requireArea("suppliers");
  const supplierId = num(formData.get("supplierId"));
  const kind = String(formData.get("kind") || "payment"); // purchase | payment
  const amountRial = Math.round(num(formData.get("amountToman")) * 10);
  if (!supplierId || amountRial <= 0) redirect(`/suppliers/${supplierId}?error=amount`);

  const delta = kind === "purchase" ? amountRial : -amountRial;
  const db = await getDb();
  await db.insert(supplierLedger).values({ supplierId, kind, deltaRial: delta, note: str(formData.get("note")) });
  revalidatePath(`/suppliers/${supplierId}`);
  redirect(`/suppliers/${supplierId}`);
}

/** Delete a supplier, but only if nothing references it (products, product mappings, ledger,
 *  delivery notes). A supplier that appears in history is kept so the books stay intact. */
export async function deleteSupplier(formData: FormData) {
  await requireArea("suppliers");
  const id = num(formData.get("id"));
  if (!id) redirect("/suppliers");
  const db = await getDb();
  const hasRow = async (q: Promise<{ id: number }[]>) => (await q).length > 0;
  const inUse =
    (await hasRow(db.select({ id: product.id }).from(product).where(eq(product.supplierId, id)).limit(1))) ||
    (await hasRow(db.select({ id: productSupplier.id }).from(productSupplier).where(eq(productSupplier.supplierId, id)).limit(1))) ||
    (await hasRow(db.select({ id: supplierLedger.id }).from(supplierLedger).where(eq(supplierLedger.supplierId, id)).limit(1))) ||
    (await hasRow(db.select({ id: deliveryNote.id }).from(deliveryNote).where(eq(deliveryNote.supplierId, id)).limit(1)));
  if (inUse) redirect(`/suppliers/${id}?error=inuse`);
  await db.delete(supplier).where(eq(supplier.id, id));
  revalidatePath("/suppliers");
  redirect("/suppliers");
}
