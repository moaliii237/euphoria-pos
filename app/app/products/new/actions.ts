"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { brand, product, sku, priceHistory, uom, lot, inventory, location, productSupplier } from "@/db/schema";
import { digitsFaToEn, parseNumber } from "@/lib/digits";
import { requireArea } from "@/lib/auth";

const str = (v: FormDataEntryValue | null) => {
  const t = v == null ? "" : digitsFaToEn(String(v)).trim();
  return t === "" ? null : t;
};
const num = (v: FormDataEntryValue | null) => {
  const n = parseNumber(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};

export async function createProduct(formData: FormData) {
  await requireArea("products");
  const db = await getDb();
  const name = str(formData.get("name"));
  if (!name) redirect("/products/new?error=name");

  // brand: pick existing, or create from the typed name.
  let brandId = num(formData.get("brandId")) || 0;
  const newBrand = str(formData.get("newBrand"));
  if (newBrand) {
    const existing = await db.select().from(brand).where(eq(brand.name, newBrand));
    if (existing[0]) brandId = existing[0].id;
    else {
      const [b] = await db.insert(brand).values({ name: newBrand, nameFa: newBrand, isOwnBrand: false }).returning({ id: brand.id });
      brandId = b.id;
    }
  }
  if (!brandId) redirect("/products/new?error=brand");

  const category = String(formData.get("category") || "tile");
  const isTile = category === "tile";
  const sellCode = String(formData.get("sellUnit") || (isTile ? "sqm" : "bag"));

  const [sellU] = await db.select().from(uom).where(eq(uom.code, sellCode));
  const [boxU] = await db.select().from(uom).where(eq(uom.code, "box"));
  const primaryUomId = isTile ? boxU.id : sellU.id;

  const boxSqm = num(formData.get("boxSqm"));
  const piecesPerBox = num(formData.get("piecesPerBox"));
  const formatId = num(formData.get("formatId")) || null;

  const supplierId = num(formData.get("supplierId")) || null;
  const [prod] = await db.insert(product).values({
    brandId, supplierId, name: name!, nameFa: name!, category,
    formatId: isTile ? formatId : null,
    piecesPerBox: isTile && piecesPerBox ? piecesPerBox : null,
    boxSqm: isTile && boxSqm ? String(boxSqm) : null,
    usage: str(formData.get("usage")),
    shadeVariation: str(formData.get("shade")),
    primaryUomId, sellInUomId: sellU.id,
    shenaseKala: str(formData.get("shenaseKala")),
    moadianVatRate: String((num(formData.get("vatPct")) || 10) / 100),
  }).returning({ id: product.id });

  const [theSku] = await db.insert(sku).values({ productId: prod.id, skuCode: `P${prod.id}` }).returning({ id: sku.id });

  const priceToman = num(formData.get("priceToman"));
  const costToman = num(formData.get("costToman"));
  await db.insert(priceHistory).values({
    skuId: theSku.id, uomId: sellU.id, unitPriceRial: Math.round(priceToman * 10),
    costRial: costToman ? Math.round(costToman * 10) : null, effectiveFrom: new Date(),
  });

  // Record the supplier mapping (with that supplier's own name for this tile, if different).
  if (supplierId) {
    await db.insert(productSupplier).values({
      productId: prod.id, supplierId,
      supplierProductName: str(formData.get("supplierProductName")),
      supplierSku: str(formData.get("supplierSku")),
      costRial: costToman ? Math.round(costToman * 10) : null,
      isPreferred: true,
    }).onConflictDoNothing();
  }

  // opening stock (optional)
  const openBoxes = num(formData.get("openBoxes"));
  if (openBoxes > 0) {
    const [loc] = await db.select().from(location).where(eq(location.code, "SHOWROOM"));
    let lotId: number | null = null;
    const lotCode = str(formData.get("lotCode"));
    if (isTile) {
      const [l] = await db.insert(lot).values({
        skuId: theSku.id, lotCode: lotCode ?? "INIT", caliber: str(formData.get("caliber")), receivedAt: new Date(),
      }).returning({ id: lot.id });
      lotId = l.id;
    }
    await db.insert(inventory).values({ skuId: theSku.id, lotId, locationId: loc.id, qtyOnHand: String(openBoxes) });
  }

  revalidatePath("/products");
  redirect("/products");
}
