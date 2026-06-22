"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { setting } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { parseNumber } from "@/lib/digits";

async function upsert(key: string, value: string) {
  const db = await getDb();
  const [ex] = await db.select({ id: setting.id }).from(setting).where(eq(setting.key, key));
  if (ex) await db.update(setting).set({ value }).where(eq(setting.id, ex.id));
  else await db.insert(setting).values({ key, value });
}

/** Owner/admin: business name + sales targets. */
export async function saveSettings(formData: FormData) {
  if (!can((await getSession())?.role, "settings")) redirect("/");
  const name = String(formData.get("businessName") ?? "").trim();
  const daily = Math.round(parseNumber(String(formData.get("dailyTarget") ?? "0")) * 10);
  const monthly = Math.round(parseNumber(String(formData.get("monthlyTarget") ?? "0")) * 10);
  if (name) await upsert("business_name", name);
  if (daily > 0) await upsert("daily_target_rial", String(daily));
  if (monthly > 0) await upsert("monthly_target_rial", String(monthly));
  revalidatePath("/"); revalidatePath("/settings");
  redirect("/settings");
}

const WIDGETS = ["salesboard", "calendar", "reminders", "recent", "lowstock", "customers"];

/** Each user personalizes which home-page widgets they see. Stores the HIDDEN ones. */
export async function saveDashboardPrefs(formData: FormData) {
  const s = await getSession();
  if (!s) redirect("/login");
  const hidden = WIDGETS.filter((w) => formData.get(`w_${w}`) !== "on");
  await upsert(`dash_${s.uid}`, hidden.join(","));
  revalidatePath("/");
  redirect("/");
}
