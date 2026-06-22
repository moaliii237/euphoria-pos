"use server";

import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { brand, product, sku, priceHistory, uom, lot, inventory, location, format } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";

export interface ImportRow {
  name: string;
  brand?: string;
  format?: string;       // e.g. "60x60"
  boxSqm?: number;
  piecesPerBox?: number;
  unit?: string;         // sqm|box|bag|kg|piece
  priceToman?: number;
  lot?: string;
  boxes?: number;        // availability to ADD
  shenaseKala?: string;
}

export interface ImportResult {
  ok: boolean;
  created: number;
  matched: number;
  stockAdded: number;   // total boxes/units added
  errors: string[];
}

/** Map uploaded rows to our schema and add availability. Creates brands/products/lots as needed. */
export async function importProducts(rows: ImportRow[]): Promise<ImportResult> {
  // This action returns a result (not a redirect), so reject without permission as a failed result.
  if (!can((await getSession())?.role, "products")) {
    return { ok: false, created: 0, matched: 0, stockAdded: 0, errors: ["دسترسی لازم را ندارید."] };
  }
  const db = await getDb();
  const res: ImportResult = { ok: true, created: 0, matched: 0, stockAdded: 0, errors: [] };

  const [boxU] = await db.select().from(uom).where(eq(uom.code, "box"));
  const [loc] = await db.select().from(location).where(eq(location.code, "SHOWROOM"));

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    try {
      if (!r.name) { res.errors.push(`ردیف ${i + 1}: نام خالی است`); continue; }

      // brand: find-or-create; default to own brand "Euphoria"
      const brandName = (r.brand || "Euphoria").trim();
      let brandId: number;
      const [bExist] = await db.select().from(brand).where(eq(brand.name, brandName));
      if (bExist) brandId = bExist.id;
      else {
        const [b] = await db.insert(brand).values({ name: brandName, nameFa: brandName, isOwnBrand: brandName === "Euphoria" }).returning({ id: brand.id });
        brandId = b.id;
      }

      const unitCode = r.unit || "sqm";
      const [sellU] = await db.select().from(uom).where(eq(uom.code, unitCode));
      if (!sellU) { res.errors.push(`ردیف ${i + 1}: واحد نامعتبر «${unitCode}»`); continue; }
      const isTile = unitCode === "sqm" || Boolean(r.boxSqm);

      // format (optional, by code)
      let formatId: number | null = null;
      if (r.format) {
        const [f] = await db.select().from(format).where(eq(format.code, r.format));
        if (f) formatId = f.id;
      }

      // product: find by (brand, name) else create (+sku+price)
      const [pExist] = await db.select({ id: product.id }).from(product).where(and(eq(product.brandId, brandId), eq(product.name, r.name)));
      let productId: number, skuId: number;
      if (pExist) {
        productId = pExist.id;
        const [s] = await db.select({ id: sku.id }).from(sku).where(eq(sku.productId, productId));
        skuId = s.id;
        res.matched++;
        if (r.priceToman) {
          // close the open price, open a new one
          await db.update(priceHistory).set({ effectiveTo: new Date() })
            .where(and(eq(priceHistory.skuId, skuId), isNull(priceHistory.effectiveTo)));
          await db.insert(priceHistory).values({ skuId, uomId: sellU.id, unitPriceRial: Math.round(r.priceToman * 10), effectiveFrom: new Date() });
        }
      } else {
        const [p] = await db.insert(product).values({
          brandId, name: r.name, nameFa: r.name, category: isTile ? "tile" : "accessory",
          formatId, piecesPerBox: r.piecesPerBox ?? null, boxSqm: r.boxSqm ? String(r.boxSqm) : null,
          primaryUomId: isTile ? boxU.id : sellU.id, sellInUomId: sellU.id,
          shenaseKala: r.shenaseKala ?? null, moadianVatRate: "0.1000",
        }).returning({ id: product.id });
        productId = p.id;
        const [s] = await db.insert(sku).values({ productId, skuCode: `P${productId}` }).returning({ id: sku.id });
        skuId = s.id;
        if (r.priceToman) await db.insert(priceHistory).values({ skuId, uomId: sellU.id, unitPriceRial: Math.round(r.priceToman * 10), effectiveFrom: new Date() });
        res.created++;
      }

      // availability
      const boxes = r.boxes ?? 0;
      if (boxes > 0) {
        let lotId: number | null = null;
        if (isTile) {
          const code = r.lot || "IMPORT";
          const [lExist] = await db.select({ id: lot.id }).from(lot).where(and(eq(lot.skuId, skuId), eq(lot.lotCode, code)));
          if (lExist) lotId = lExist.id;
          else {
            const [l] = await db.insert(lot).values({ skuId, lotCode: code, receivedAt: new Date() }).returning({ id: lot.id });
            lotId = l.id;
          }
        }
        const where = lotId
          ? and(eq(inventory.skuId, skuId), eq(inventory.lotId, lotId), eq(inventory.locationId, loc.id))
          : and(eq(inventory.skuId, skuId), isNull(inventory.lotId), eq(inventory.locationId, loc.id));
        const [invExist] = await db.select({ id: inventory.id, q: inventory.qtyOnHand }).from(inventory).where(where);
        if (invExist) await db.update(inventory).set({ qtyOnHand: String(Number(invExist.q) + boxes) }).where(eq(inventory.id, invExist.id));
        else await db.insert(inventory).values({ skuId, lotId, locationId: loc.id, qtyOnHand: String(boxes) });
        res.stockAdded += boxes;
      }
    } catch (e) {
      res.errors.push(`ردیف ${i + 1}: ${(e as Error).message}`);
    }
  }
  res.ok = res.errors.length === 0;
  return res;
}
