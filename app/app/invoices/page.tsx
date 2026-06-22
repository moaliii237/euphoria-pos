import Link from "next/link";
import { listInvoices } from "@/lib/queries";
import { formatToman } from "@/lib/money";
import { formatJalali } from "@/lib/date";
import { IconPlus } from "../_components/icons";
import { LiveRefresh } from "../_components/LiveRefresh";

export const dynamic = "force-dynamic";

const statusFa: Record<string, string> = {
  confirmed_paid: "پرداخت شده", confirmed_deposit: "بیعانه", quote: "پیش‌فاکتور",
  returned: "مرجوعی", cancelled: "لغو شده", draft: "پیش‌نویس",
};

export default async function InvoicesPage() {
  const rows = await listInvoices();
  return (
    <>
      <LiveRefresh topics={["invoices"]} />
      <div className="page-head">
        <div><h1 className="page-title">فاکتورها</h1><p className="page-sub">{rows.length} فاکتور</p></div>
        <Link href="/invoices/new" className="btn btn-gold right"><IconPlus size={18} /> فاکتور جدید</Link>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        {rows.length === 0 ? <p className="muted" style={{ padding: 22 }}>هنوز فاکتوری ثبت نشده.</p> : (
          <table className="table">
            <thead><tr><th>شماره</th><th>مشتری</th><th>تاریخ</th><th>وضعیت</th><th>مبلغ</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="num">{r.invoiceNo}</td>
                  <td>{r.customerName}</td>
                  <td className="num">{formatJalali(r.createdAt)}</td>
                  <td><span className="chip">{statusFa[r.status] ?? r.status}</span></td>
                  <td className="num">{formatToman(r.totalRial)}</td>
                  <td><Link href={`/invoices/${r.id}`} className="btn">رسید</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
