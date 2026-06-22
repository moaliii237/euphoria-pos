"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { productSupplier } from "@/db/schema";
import { requireArea } from "@/lib/auth";
import { digitsFaToEn, parseNumber } from "@/lib/digits";

const str = (v: FormDataEntryValue | null) => { const t = v == null ? "" : digitsFaToEn(String(v)).trim(); return t === "" ? null : t; };
const num = (v: FormDataEntryValue | null) => { const n = parseNumber(String(v ?? "")); return Number.isFinite(n) ? n : 0; };

/** Attach a supplier to a product (or update its details): the supplier's own name, code and cost. */
export async function addProductSupplier(formData: FormData) {
  await requireArea("products");
  const productId = num(formData.get("productId"));
  const supplierId = num(formData.get("supplierId"));
  if (!productId || !supplierId) redirect(`/products/${productId}?error=1`);

  const costToman = num(formData.get("costToman"));
  const isPreferred = formData.get("isPreferred") === "on";
  const values = {
    supplierProductName: str(formData.get("supplierProductName")),
    supplierSku: str(formData.get("supplierSku")),
    costRial: costToman > 0 ? Math.round(costToman * 10) : null,
    isPreferred,
  };

  const db = await getDb();
  // One row per (product, supplier): insert, or update if the pair already exists.
  await db.insert(productSupplier).values({ productId, supplierId, ...values })
    .onConflictDoUpdate({ target: [productSupplier.productId, productSupplier.supplierId], set: values });

  revalidatePath(`/products/${productId}`);
  redirect(`/products/${productId}`);
}

export async function removeProductSupplier(formData: FormData) {
  await requireArea("products");
  const productId = num(formData.get("productId"));
  const supplierId = num(formData.get("supplierId"));
  if (!productId || !supplierId) return;
  const db = await getDb();
  await db.delete(productSupplier).where(and(eq(productSupplier.productId, productId), eq(productSupplier.supplierId, supplierId)));
  revalidatePath(`/products/${productId}`);
}
