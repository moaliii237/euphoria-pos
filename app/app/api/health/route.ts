import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { appUser } from "@/db/schema";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * Readiness probe. Touches the database so the desktop launcher can wait until the embedded
 * Postgres has migrated and seeded before it shows the window. Returns the user count so a
 * fresh install (only the base/owner account) is distinguishable from a populated one.
 * No secrets, no PII, so it is safe to expose on localhost.
 */
export async function GET() {
  try {
    const db = await getDb();
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(appUser);
    return NextResponse.json({ ok: true, ready: true, users: n });
  } catch (err) {
    return NextResponse.json({ ok: false, ready: false, error: (err as Error).message }, { status: 503 });
  }
}
