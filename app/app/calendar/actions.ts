"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { event } from "@/db/schema";
import { parseJalali } from "@/lib/date";
import { digitsFaToEn, parseNumber } from "@/lib/digits";
import { requireArea } from "@/lib/auth";

const str = (v: FormDataEntryValue | null) => { const t = v == null ? "" : digitsFaToEn(String(v)).trim(); return t === "" ? null : t; };

export async function addEvent(formData: FormData) {
  await requireArea("birthdays"); // every staff role has this; just enforces a real permission, not bare login
  const title = str(formData.get("title"));
  const j = parseJalali(String(formData.get("date") ?? ""));
  if (!title || !j) redirect("/calendar/new?error=1");

  const kind = String(formData.get("kind") || "note");
  const amountToman = parseNumber(String(formData.get("amountToman") ?? ""));
  const customerId = Number(formData.get("customerId")) || null;

  const db = await getDb();
  await db.insert(event).values({
    kind, title: title!, jyear: j!.jy, jmonth: j!.jm, jday: j!.jd,
    amountRial: Number.isFinite(amountToman) && amountToman > 0 ? Math.round(amountToman * 10) : null,
    customerId, note: str(formData.get("note")),
  });
  revalidatePath("/");
  redirect("/");
}

export async function markEventDone(formData: FormData) {
  await requireArea("birthdays");
  const id = Number(formData.get("id"));
  if (!id) return;
  const db = await getDb();
  await db.update(event).set({ status: "done" }).where(eq(event.id, id));
  revalidatePath("/");
}
