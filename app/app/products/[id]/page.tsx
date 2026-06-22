import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getProductDetail, listSuppliersSimple } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { formatToman } from "@/lib/money";
import { addProductSupplier, removeProductSupplier } from "./actions";

export const dynamic = "force-dynamic";

// Product detail: shows our product (the name the CUSTOMER sees on the receipt) and the list of
// suppliers that stock it. The SAME tile is often sold by different suppliers under different
// names, so each supplier row carries that supplier's own name/code/cost. The driver's حواله then
// prints the right supplier's name for the garage.
export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  if (!can((await getSession())?.role, "products")) redirect("/");
  const { id } = await params;
  const data = await getProductDetail(Number(id));
  if (!data) notFound();
  const { product, suppliers } = data;
  const allSuppliers = await listSuppliersSimple();
  // suppliers not yet attached, to offer in the add form
  const attached = new Set(suppliers.map((s) => s.supplierId));
  const available = allSuppliers.filter((s) => !attached.has(s.id));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{product.name}</h1>
          <p className="page-sub">
            برند {product.brandName} · قیمت فروش: {product.price ? formatToman(product.price) : "-"}
            {product.boxSqm ? ` · هر کارتن ${Number(product.boxSqm)} متر مربع` : ""}
          </p>
        </div>
        <Link href="/products" className="btn right">بازگشت به کالاها</Link>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="section-title" style={{ marginBottom: 10 }}>تأمین‌کنندگان این کالا</div>
        <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
          نام کالا روی رسید فروش همان «{product.name}» است. اگر هر تأمین‌کننده این کاشی را با نام دیگری می‌شناسد، آن نام را اینجا ثبت کنید تا روی حواله همان تأمین‌کننده چاپ شود.
        </p>
        {suppliers.length === 0 ? (
          <p className="muted">هنوز تأمین‌کننده‌ای برای این کالا ثبت نشده.</p>
        ) : (
          <table className="table">
            <thead><tr><th>تأمین‌کننده</th><th>نام کالا نزد تأمین‌کننده</th><th>کد</th><th>قیمت خرید</th><th>ترجیحی</th><th></th></tr></thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td>{s.supplierName}</td>
                  <td>{s.supplierProductName ?? <span className="muted">(همان نام ما)</span>}</td>
                  <td className="num">{s.supplierSku ?? "-"}</td>
                  <td className="num">{s.costRial ? formatToman(s.costRial) : "-"}</td>
                  <td>{s.isPreferred ? <span className="chip own">ترجیحی</span> : ""}</td>
                  <td>
                    <form action={removeProductSupplier}>
                      <input type="hidden" name="productId" value={product.id} />
                      <input type="hidden" name="supplierId" value={s.supplierId} />
                      <button className="btn btn-danger" type="submit">حذف</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card" style={{ maxWidth: 640 }}>
        <div className="section-title" style={{ marginBottom: 10 }}>افزودن / ویرایش تأمین‌کننده</div>
        {available.length === 0 && suppliers.length > 0 ? (
          <p className="muted">همه تأمین‌کنندگان به این کالا اضافه شده‌اند.</p>
        ) : (
          <form action={addProductSupplier} className="form">
            <div className="form-row">
              <div className="field">
                <label>تأمین‌کننده</label>
                <select className="select" name="supplierId" required defaultValue="">
                  <option value="" disabled>انتخاب کنید...</option>
                  {allSuppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>نام کالا نزد این تأمین‌کننده</label>
                <input className="input" name="supplierProductName" placeholder={`مثلا اگر فرق دارد، وگرنه خالی`} />
              </div>
            </div>
            <div className="form-row">
              <div className="field"><label>کد تأمین‌کننده</label><input className="input num" name="supplierSku" /></div>
              <div className="field"><label>قیمت خرید (تومان)</label><input className="input num" name="costToman" inputMode="numeric" /></div>
            </div>
            <label className="row" style={{ gap: 8, fontSize: 13 }}>
              <input type="checkbox" name="isPreferred" style={{ width: 16, height: 16, accentColor: "var(--gold)" }} />
              تأمین‌کننده ترجیحی برای این کالا
            </label>
            <div className="actions"><button className="btn btn-gold" type="submit">ذخیره تأمین‌کننده</button></div>
          </form>
        )}
      </div>
    </>
  );
}
