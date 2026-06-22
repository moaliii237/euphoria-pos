import Link from "next/link";
import { requireArea } from "@/lib/auth";
import { getSupplierPayables } from "@/lib/queries";
import { formatToman } from "@/lib/money";
import { formatJalali } from "@/lib/date";
import { setSupplierTerm, setDefaultTerm } from "./actions";

export const dynamic = "force-dynamic";

const fa = (n: number | string) => String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
const TERMS = [30, 60, 90, 120];

// "حساب تأمین‌کنندگان": what the shop owes each supplier and when it falls due, driven by each
// supplier's payment-term days. Owner / accountant only.
export default async function PayablesPage() {
  await requireArea("reports");
  const { rows, totals, defaultTermDays, monthLabel } = await getSupplierPayables();

  return (
    <>
      <div className="page-head">
        <div><h1 className="page-title">حساب تأمین‌کنندگان</h1><p className="page-sub">بدهی به تأمین‌کنندگان و سررسید پرداخت</p></div>
        <Link href="/suppliers" className="btn">فهرست تأمین‌کنندگان</Link>
      </div>

      <div className="kpis" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14, marginBottom: 18 }}>
        <Kpi label="کل بدهی" value={formatToman(totals.owed)} />
        <Kpi label={`سررسید این ماه (${monthLabel})`} value={formatToman(totals.dueThisMonth)} accent="gold" />
        <Kpi label="معوق (گذشته از سررسید)" value={formatToman(totals.overdue)} accent="danger" />
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <form action={setDefaultTerm} className="row" style={{ gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span className="muted" style={{ fontSize: 13 }}>مهلت پرداخت پیش‌فرض فروشگاه:</span>
          <select name="days" className="select" defaultValue={defaultTermDays} style={{ width: 140 }}>
            {TERMS.map((t) => <option key={t} value={t}>{fa(t)} روز</option>)}
          </select>
          <button className="btn btn-primary" type="submit">ذخیره پیش‌فرض</button>
          <span className="muted" style={{ fontSize: 12 }}>برای تأمین‌کنندگانی که مهلت اختصاصی ندارند به‌کار می‌رود.</span>
        </form>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="table">
          <thead>
            <tr><th>تأمین‌کننده</th><th>مهلت پرداخت</th><th>کل بدهی</th><th>سررسید این ماه</th><th>معوق</th><th>نزدیک‌ترین سررسید</th><th>تنظیم مهلت</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="muted" style={{ padding: 20, textAlign: "center" }}>تأمین‌کننده‌ای ثبت نشده است.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td style={{ textAlign: "start" }}><Link href={`/suppliers/${r.id}`}>{r.name}</Link></td>
                <td className="num">{fa(r.termDays)} روز{r.usesDefault && <span className="muted" style={{ fontSize: 11 }}> (پیش‌فرض)</span>}</td>
                <td className="num" style={{ fontWeight: 700 }}>{formatToman(r.owed)}</td>
                <td className="num">{r.dueThisMonth > 0 ? formatToman(r.dueThisMonth) : "-"}</td>
                <td className="num" style={{ color: r.overdue > 0 ? "#c0392b" : undefined }}>{r.overdue > 0 ? formatToman(r.overdue) : "-"}</td>
                <td className="num">{r.nextDue ? fa(formatJalali(r.nextDue)) : "-"}</td>
                <td>
                  <form action={setSupplierTerm} className="row" style={{ gap: 6 }}>
                    <input type="hidden" name="supplierId" value={r.id} />
                    <select name="termDays" className="select" defaultValue={r.usesDefault ? "" : String(r.termDays)} style={{ width: 110 }}>
                      <option value="">پیش‌فرض</option>
                      {TERMS.map((t) => <option key={t} value={t}>{fa(t)} روز</option>)}
                    </select>
                    <button className="btn" type="submit" style={{ padding: "5px 10px" }}>ثبت</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
        با هر فروش، بهای خرید کالاها از تأمین‌کننده به‌صورت خودکار ثبت می‌شود و سررسید آن = تاریخ خرید + مهلت پرداخت تأمین‌کننده است.
        پرداخت‌ها از قدیمی‌ترین بدهی کسر می‌شوند.
      </p>
    </>
  );
}

function Kpi({ label, value, accent }: { label: string; value: string; accent?: "gold" | "danger" }) {
  const color = accent === "danger" ? "#c0392b" : accent === "gold" ? "var(--navy-700)" : undefined;
  return (
    <div className="card kpi" style={{ borderTop: accent ? `3px solid ${accent === "danger" ? "#c0392b" : "var(--gold)"}` : undefined }}>
      <div className="muted" style={{ fontSize: 13 }}>{label}</div>
      <div className="value num" style={{ fontSize: 22, fontWeight: 800, color }}>{value}</div>
    </div>
  );
}
