"use client";

import Link from "next/link";
import { useState } from "react";

interface Brand { id: number; label: string; isOwn: boolean; products: { id: number; name: string }[] }

// Brand selector for the new-product form. When a brand is chosen it shows the products that brand
// ALREADY has, so the user notices if the tile is a duplicate. The same physical tile from another
// supplier should usually be added as a SUPPLIER on the existing product (a link is offered),
// not registered again as a new product.
export function BrandPicker({ brands }: { brands: Brand[] }) {
  const [brandId, setBrandId] = useState<string>("");
  const selected = brands.find((b) => String(b.id) === brandId);

  return (
    <div className="form-row">
      <div className="field">
        <label>برند موجود</label>
        <select className="select" name="brandId" value={brandId} onChange={(e) => setBrandId(e.target.value)}>
          <option value="">- انتخاب -</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.label}{b.isOwn ? " (خودمان)" : ""}</option>)}
        </select>
        {selected && selected.products.length > 0 && (
          <div className="banner" style={{ marginTop: 8, fontSize: 12.5, lineHeight: 1.9 }}>
            این برند {selected.products.length} کالا دارد:{" "}
            {selected.products.map((p, i) => (
              <span key={p.id}>
                <Link href={`/products/${p.id}`} className="link">{p.name}</Link>{i < selected.products.length - 1 ? "، " : ""}
              </span>
            ))}
            <div className="muted" style={{ marginTop: 4 }}>
              اگر همین کاشی است و فقط تأمین‌کننده فرق دارد، روی نام آن بزنید و تأمین‌کننده جدید را اضافه کنید (نه کالای جدید).
            </div>
          </div>
        )}
      </div>
      <div className="field"><label>یا برند جدید</label><input className="input" name="newBrand" placeholder="نام برند جدید" /></div>
    </div>
  );
}
