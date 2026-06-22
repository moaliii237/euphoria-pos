"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { supplier, setting } from "@/db/schema";
import { requireArea } from "@/lib/auth";

// Set how many days we have to pay ONE supplier (empty = use the shop default). Owner & accountant
// (the "reports" area) may change it.
export async function setSupplierTerm(formData: FormData) {
  await requireArea("reports");
  const id = Number(formData.get("supplierId"));
  if (!id) return;
  const raw = String(formData.get("termDays") || "").trim();
  const days = raw === "" ? null : Math.max(0, Number(raw) || 0);
  const db = await getDb();
  await db.update(supplier).set({ paymentTermDays: days }).where(eq(supplier.id, id));
  revalidatePath("/suppliers/payables");
}

// Set the shop-wide default payment term used for any supplier without its own.
export async function setDefaultTerm(formData: FormData) {
  await requireArea("reports");
  const days = Math.max(0, Number(formData.get("days")) || 30);
  const db = await getDb();
  await db.insert(setting).values({ key: "default_payment_term_days", value: String(days) })
    .onConflictDoUpdate({ target: setting.key, set: { value: String(days) } });
  revalidatePath("/suppliers/payables");
}
