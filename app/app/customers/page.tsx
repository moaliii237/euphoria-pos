import Link from "next/link";
import { redirect } from "next/navigation";
import { listCustomersWithStats } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { formatToman } from "@/lib/money";
import { formatJalali } from "@/lib/date";
import { digitsEnToFa } from "@/lib/digits";
import { IconPlus } from "../_components/icons";
import { LiveRefresh } from "../_components/LiveRefresh";

export const dynamic = "force-dynamic";

const typeFa: Record<string, string> = {
  retail: "خرده", contractor: "پیمانکار", installer: "نصاب", wholesale: "عمده",
};
const gradeColor: Record<string, string> = { A: "own", B: "", C: "lot" };

export default async function CustomersPage() {
  if (!can((await getSession())?.role, "customers")) redirect("/");
  const rows = await listCustomersWithStats();

  return (
    <>
      <LiveRefresh topics={["customers"]} />
      <div className="page-head">
        <div>
          <h1 className="page-title">مشتریان</h1>
          <p className="page-sub">{digitsEnToFa(String(rows.length))} مشتری · درجه A بهترین خریداران است</p>
        </div>
        <Link href="/customers/new" className="btn btn-gold right"><IconPlus size={18} /> مشتری جدید</Link>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="table">
          <thead>
            <tr><th>درجه</th><th>نام</th><th>تلفن</th><th>نوع</th><th>مجموع خرید</th><th>خریدها</th><th>مانده حساب</th><th>آخرین خرید</th></tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td>{c.grade ? <span className={`chip ${gradeColor[c.grade] ?? ""}`}>{c.grade}</span> : <span className="muted">-</span>}</td>
                <td><Link href={`/customers/${c.id}`} className="link">{[c.firstName, c.lastName].filter(Boolean).join(" ") || c.phone}</Link></td>
                <td className="num">{c.phone}</td>
                <td><span className="chip">{typeFa[c.customerType] ?? c.customerType}</span></td>
                <td className="num">{c.totalSpent ? formatToman(c.totalSpent) : "-"}</td>
                <td className="num">{c.orderCount ? digitsEnToFa(String(c.orderCount)) : "-"}</td>
                <td className="num" style={{ color: c.balanceRial > 0 ? "#e06666" : undefined }}>{formatToman(c.balanceRial)}</td>
                <td className="num">{c.lastPurchase ? formatJalali(c.lastPurchase) : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
