"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appUser } from "@/db/schema";
import { verifyPassword } from "@/lib/auth-core";
import { setSession, clearSession } from "@/lib/auth";
import { digitsFaToEn } from "@/lib/digits";

export async function login(formData: FormData) {
  const username = digitsFaToEn(String(formData.get("username") ?? "")).trim();
  const password = String(formData.get("password") ?? "");
  const db = await getDb();
  const [user] = await db.select().from(appUser).where(eq(appUser.username, username));
  if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
    redirect("/login?error=1");
  }
  await setSession({ uid: user.id, name: user.displayName, role: user.role });
  redirect("/");
}

export async function logout() {
  await clearSession();
  redirect("/login");
}
