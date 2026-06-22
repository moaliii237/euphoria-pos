// Database client. DEFAULT is PGlite: a real Postgres that runs in-process and persists to a
// local folder, so `npm run dev` works with zero Docker and zero install. The schema is pure
// pg-core, so swapping to a real Postgres server later is a driver change, not a rewrite.
//
// On first access it auto-migrates (from ./drizzle) and seeds demo data, so the app is never
// staring at empty tables. Everything calls `await getDb()`.

import { PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";
import { seedIfEmpty } from "./seed";

export type DB = PgliteDatabase<typeof schema>;

const g = globalThis as unknown as { _dbPromise?: Promise<DB> };

async function init(): Promise<DB> {
  const client = await PGlite.create(process.env.PGLITE_DIR ?? "./.pglite-data");
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  await seedIfEmpty(db);
  return db;
}

/** Get the singleton db (migrated + seeded). */
export function getDb(): Promise<DB> {
  if (!g._dbPromise) g._dbPromise = init();
  return g._dbPromise;
}

export { schema };
