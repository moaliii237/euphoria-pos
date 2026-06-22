import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSupplierDetail } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { formatToman } from "@/lib/money";
import { formatJalali } from "@/lib/date";
import { addLedgerEntry, deleteSupplier } from "../actions";

export const dynamic = "force-dynamic";

const kindFa: Record<string, string> = { purchase: "خرید (بدهکار شدیم)", payment: "پرداخت", adjust: "اصلاح" };

export default async function SupplierDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  if (!can((await getSession())?.role, "suppliers")) redirect("/");
  const { id } = await params;
  const { error } = await searchParams;
  const data = await getSupplierDetail(Number(id));
  if (!data) notFound();
  const { supplier: s, ledger, balance, products } = data;
  // A supplier can only be deleted when nothing references it; otherwise we keep it for history.
  const canDelete = products.length === 0 && ledger.length === 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{s.name}</h1>
          <p className="page-sub">{s.phone ?? ""}{s.leadTimeDays ? ` · مهلت تحویل ${s.leadTimeDays} روز` : ""}</p>
        </div>
        <div className="row right">
          {canDelete ? (
            <form action={deleteSupplier}>
              <input type="hidden" name="id" value={s.id} />
              <button type="submit" className="btn btn-danger">حذف تأمین‌کننده</button>
            </form>
          ) : null}
          <Link href="/suppliers" className="btn">بازگشت</Link>
        </div>
      </div>

      {error === "inuse" && (
        <p className="banner warn" style={{ marginBottom: 14 }}>
          این تأمین‌کننده در کالاها یا تراکنش‌ها استفاده شده و برای حفظ سوابق قابل حذف نیست.
        </p>
      )}

      <div className="grid" style={{ gridTemplateColumns: "1fr 1.4fr", alignItems: "start" }}>
        <div className="grid" style={{ gap: 16 }}>
          <div className="card kpi gold">
            <div className="ico" style={{ fontSize: 20 }}>₸</div>
            <div><div className="label">مانده بدهی ما</div>
              <div className="value num sm" style={{ color: balance > 0 ? "var(--danger)" : "var(--good)" }}>{formatToman(balance)}</div></div>
          </div>

          <div className="card">
            <div className="form-section">ثبت تراکنش</div>
            <form action={addLedgerEntry} className="form" style={{ marginTop: 12 }}>
              <input type="hidden" name="supplierId" value={s.id} />
              <div className="field"><label>نوع</label>
                <select className="select" name="kind" defaultValue="payment">
                  <option value="payment">پرداخت به تأمین‌کننده</option>
                  <option value="purchase">خرید جدید (افزایش بدهی)</option>
                </select>
              </div>
              <div className="field"><label>مبلغ (تومان)</label><input className="input num" name="amountToman" required /></div>
              <div className="field"><label>توضیح</label><input className="input" name="note" /></div>
              <button type="submit" className="btn btn-gold">ثبت</button>
            </form>
          </div>

          <div className="card">
            <div className="form-section">کالاهای این تأمین‌کننده</div>
            {products.length === 0 ? <p className="muted" style={{ marginTop: 10 }}>کالایی ثبت نشده.</p> : (
              <table className="table" style={{ marginTop: 8 }}>
                <tbody>{products.map((p) => <tr key={p.id}><td>{p.name}</td><td><span className="chip">{p.brand}</span></td></tr>)}</tbody>
              </table>
            )}
          </div>
        </div>

        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "14px 18px" }} className="form-section">دفتر حساب</div>
          {ledger.length === 0 ? <p className="muted" style={{ padding: 18 }}>تراکنشی ثبت نشده.</p> : (
            <table className="table">
              <thead><tr><th>تاریخ</th><th>نوع</th><th>توضیح</th><th>مبلغ</th></tr></thead>
              <tbody>
                {ledger.map((l) => (
                  <tr key={l.id}>
                    <td className="num">{formatJalali(l.at)}</td>
                    <td>{kindFa[l.kind] ?? l.kind}</td>
                    <td>{l.note ?? "-"}</td>
                    <td className="num" style={{ color: l.deltaRial > 0 ? "var(--danger)" : "var(--good)" }}>
                      {l.deltaRial > 0 ? "+" : ""}{formatToman(l.deltaRial)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
