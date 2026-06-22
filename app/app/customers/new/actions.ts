"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { customer } from "@/db/schema";
import { digitsFaToEn } from "@/lib/digits";
import { parseJalali } from "@/lib/date";
import { requireArea } from "@/lib/auth";

function s(v: FormDataEntryValue | null): string | null {
  const t = v == null ? "" : digitsFaToEn(String(v)).trim();
  return t === "" ? null : t;
}

export async function createCustomer(formData: FormData) {
  await requireArea("customers");
  const phone = s(formData.get("phone"));
  if (!phone) redirect("/customers/new?error=phone");

  const birth = parseJalali(String(formData.get("birth") ?? ""));
  const db = await getDb();
  await db.insert(customer).values({
    phone: phone!,
    firstName: s(formData.get("firstName")),
    lastName: s(formData.get("lastName")),
    customerType: String(formData.get("customerType") || "retail"),
    city: s(formData.get("city")),
    addressLine: s(formData.get("address")),
    economicCode: s(formData.get("economicCode")),
    nationalId: s(formData.get("nationalId")),
    postalCode: s(formData.get("postalCode")),
    birthJYear: birth?.jy ?? null, birthJMonth: birth?.jm ?? null, birthJDay: birth?.jd ?? null,
  }).onConflictDoNothing();

  revalidatePath("/customers");
  redirect("/customers");
}
