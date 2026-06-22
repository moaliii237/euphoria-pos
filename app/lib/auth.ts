import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { signSession, verifySession, can, type SessionData } from "./auth-core";
import { getDb } from "@/db";
import { appUser } from "@/db/schema";

const COOKIE = "euphoria_session";
const SESSION_DAYS = 30;

export type Session = SessionData;

/**
 * Read the current logged-in user from the signed cookie, or null.
 * The cookie is only a claim: we re-load the user from the database on every call so that a
 * deactivated account, a deleted account, or a role change takes effect immediately (the cookie
 * still says "owner" but the DB is the source of truth).
 */
export async function getSession(): Promise<Session | null> {
  const c = await cookies();
  const claim = verifySession(c.get(COOKIE)?.value);
  if (!claim) return null;
  const db = await getDb();
  const [u] = await db
    .select({ id: appUser.id, name: appUser.displayName, role: appUser.role, active: appUser.isActive })
    .from(appUser)
    .where(eq(appUser.id, claim.uid));
  if (!u || !u.active) return null;
  return { uid: u.id, name: u.name, role: u.role };
}

export async function setSession(s: Session) {
  const c = await cookies();
  const exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  c.set(COOKIE, signSession({ ...s, exp }), { httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 24 * 60 * 60 });
}

export async function clearSession() {
  const c = await cookies();
  c.set(COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
}

/**
 * Guard a server action or page: require a logged-in user whose role may use `area`.
 * Sends anyone without permission back to the dashboard instead of letting the action run.
 * Returns the session so callers can read the user id (e.g. to stamp the salesperson).
 */
export async function requireArea(area: string): Promise<Session> {
  const s = await getSession();
  if (!can(s?.role, area)) redirect("/");
  return s!;
}
