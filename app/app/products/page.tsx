import Link from "next/link";
import { redirect } from "next/navigation";
import { getSaleItems } from "@/lib/queries";
import { formatToman } from "@/lib/money";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { IconPlus, IconBox } from "../_components/icons";
import { LiveRefresh } from "../_components/LiveRefresh";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  if (!can((await getSession())?.role, "products")) redirect("/");
  const items = await getSaleItems();

  return (
    <>
      <LiveRefresh topics={["stock"]} />
      <div className="page-head">
        <div>
          <h1 className="page-title">کالاها</h1>
          <p className="page-sub">
            {items.length} کالا. یک نام می‌تواند زیر دو برند باشد (مثلا «موکا ۶۰x۶۰»)، که دو کالای جدا هستند.
          </p>
        </div>
        <div className="row right">
          <Link href="/products/import" className="btn"><IconBox size={17} /> ورود از CSV</Link>
          <Link href="/products/new" className="btn btn-gold"><IconPlus size={18} /> کالای جدید</Link>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="table">
          <thead>
            <tr>
              <th>کالا</th>
              <th>برند</th>
              <th>سایز</th>
              <th>هر کارتن</th>
              <th>قیمت واحد</th>
              <th>موجودی</th>
              <th>سری‌های تولید (دسته)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.skuId}>
                <td><Link href={`/products/${i.productId}`} className="link">{i.productName}</Link></td>
                <td><span className={`chip${i.brandIsOwn ? " own" : ""}`}>{i.brandName}</span></td>
                <td className="num">{i.formatCode ?? "-"}</td>
                <td className="num">{i.boxSqm ? `${i.boxSqm} m²` : "-"}</td>
                <td className="num">{formatToman(i.unitPriceRial)} / {i.sellUnitFa}</td>
                <td className="num">
                  <span className={i.totalBoxes <= 10 ? "chip warn" : ""}>{i.totalBoxes} کارتن</span>
                </td>
                <td>
                  <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
                    {i.lots.length === 0 && <span className="muted">-</span>}
                    {i.lots.map((l) => (
                      <span key={l.id} className="chip lot" title={`کالیبر ${l.caliber ?? "-"}`}>
                        {l.lotCode} · {l.onHand}ک
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
