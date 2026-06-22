// Runtime smoke test for the invoice transaction guarantees (B2 + H2).
// Verifies, against the real PGlite driver, that: (1) db.transaction commits atomically,
// (2) a throw inside the transaction rolls EVERYTHING back, (3) the guarded stock decrement
// refuses to go negative. Run with: npx tsx scripts/smoke-tx.mts
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "../db/index";
import { inventory } from "../db/schema";

const db = await getDb();

const [row] = await db.select({ id: inventory.id, qty: inventory.qtyOnHand }).from(inventory).limit(1);
if (!row) { console.error("no inventory rows to test against"); process.exit(1); }
const start = Number(row.qty);
console.log(`inventory row ${row.id} starts at ${start}`);

// 1) commit path: decrement by 1 inside a transaction
await db.transaction(async (tx) => {
  await tx.update(inventory).set({ qtyOnHand: sql`${inventory.qtyOnHand} - 1` }).where(eq(inventory.id, row.id));
});
let [after] = await db.select({ qty: inventory.qtyOnHand }).from(inventory).where(eq(inventory.id, row.id));
console.log(`after commit:   ${Number(after.qty)} (expected ${start - 1})`);
if (Number(after.qty) !== start - 1) throw new Error("FAIL: commit did not persist");

// 2) rollback path: decrement then throw -> must revert
try {
  await db.transaction(async (tx) => {
    await tx.update(inventory).set({ qtyOnHand: sql`${inventory.qtyOnHand} - 5` }).where(eq(inventory.id, row.id));
    throw new Error("boom");
  });
} catch { /* expected */ }
[after] = await db.select({ qty: inventory.qtyOnHand }).from(inventory).where(eq(inventory.id, row.id));
console.log(`after rollback: ${Number(after.qty)} (expected ${start - 1})`);
if (Number(after.qty) !== start - 1) throw new Error("FAIL: rollback did not revert");

// 3) guarded decrement: try to take more than on hand -> update must affect 0 rows
const huge = String(Number(after.qty) + 1000);
const upd = await db.update(inventory)
  .set({ qtyOnHand: sql`${inventory.qtyOnHand} - 1` })
  .where(and(eq(inventory.id, row.id), gte(inventory.qtyOnHand, huge)))
  .returning({ id: inventory.id });
console.log(`guarded over-take affected ${upd.length} rows (expected 0)`);
if (upd.length !== 0) throw new Error("FAIL: guard let stock go negative");

// restore original value so the demo data is untouched
await db.update(inventory).set({ qtyOnHand: String(start) }).where(eq(inventory.id, row.id));
console.log("restored. ALL TRANSACTION GUARANTEES OK ✓");
process.exit(0);
