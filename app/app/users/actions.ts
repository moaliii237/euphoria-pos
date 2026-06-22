"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { appUser } from "@/db/schema";
import { hashPassword, can } from "@/lib/auth-core";
import { getSession } from "@/lib/auth";
import { digitsFaToEn } from "@/lib/digits";

async function requireUsersAdmin() {
  const s = await getSession();
  if (!can(s?.role, "users")) redirect("/");
  return s!;
}

// Which roles a given role is allowed to hand out. Only the developer (vendor) may mint another
// developer; an owner can create staff but never escalate someone to developer.
function assignableRoles(myRole: string): string[] {
  if (myRole === "developer") return ["developer", "owner", "accountant", "employee"];
  if (myRole === "owner") return ["owner", "accountant", "employee"];
  return [];
}

export async function createUser(formData: FormData) {
  const me = await requireUsersAdmin();
  const username = digitsFaToEn(String(formData.get("username") ?? "")).trim();
  const displayName = String(formData.get("displayName") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "employee");
  if (!username || !displayName || !password) redirect("/users/new?error=1");
  // Reject any attempt to grant a role above the creator's authority.
  if (!assignableRoles(me.role).includes(role)) redirect("/users/new?error=role");

  const db = await getDb();
  await db.insert(appUser).values({ username, displayName, passwordHash: hashPassword(password), role }).onConflictDoNothing();
  revalidatePath("/users");
  redirect("/users");
}

export async function setUserActive(formData: FormData) {
  const me = await requireUsersAdmin();
  const id = Number(formData.get("id"));
  const active = String(formData.get("active")) === "1";
  if (!id) return;
  if (id === me.uid) return; // never let an admin lock themselves out

  const db = await getDb();
  const [target] = await db.select({ role: appUser.role }).from(appUser).where(eq(appUser.id, id));
  if (!target) return;
  // Only a developer may deactivate another developer (protects the vendor account).
  if (target.role === "developer" && me.role !== "developer") return;
  await db.update(appUser).set({ isActive: active }).where(eq(appUser.id, id));
  revalidatePath("/users");
}
