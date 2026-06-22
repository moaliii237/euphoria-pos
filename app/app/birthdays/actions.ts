"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { customer, messageLog } from "@/db/schema";
import { getSms, birthdayMessage } from "@/lib/sms";
import { requireArea } from "@/lib/auth";

export async function sendBirthday(formData: FormData) {
  await requireArea("birthdays"); // sending costs money (paid SMS), so gate it
  const customerId = Number(formData.get("customerId"));
  if (!customerId) return;
  const db = await getDb();
  const [c] = await db.select().from(customer).where(eq(customer.id, customerId));
  if (!c) return;
  const name = [c.firstName, c.lastName].filter(Boolean).join(" ") || "مشتری";
  const body = birthdayMessage(name);
  const res = await getSms().send(c.phone, body);
  await db.insert(messageLog).values({ customerId, channel: "sms", kind: "birthday", body, status: res.status });
  revalidatePath("/birthdays");
}
