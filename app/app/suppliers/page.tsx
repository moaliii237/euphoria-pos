import Link from "next/link";
import { redirect } from "next/navigation";
import { getSupplierData } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { formatToman } from "@/lib/money";
import { IconPlus } from "../_components/icons";

export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  if (!can((await getSession())?.role, "suppliers")) redirect("/");
  const rows = await getSupplierData();
  const totalOwed = rows.reduce((s, r) => s + Math.max(0, r.balance), 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">تأمین‌کنندگان</h1>
          <p className="page-sub">مانده بدهی ما به هر تأمین‌کننده. کل بدهی: <strong className="num">{formatToman(totalOwed)}</strong></p>
        </div>
        <Link href="/suppliers/new" className="btn btn-gold right"><IconPlus size={18} /> تأمین‌کننده جدید</Link>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="table">
          <thead><tr><th>تأمین‌کننده</th><th>تلفن</th><th>تعداد کالا</th><th>مهلت تحویل</th><th>مانده بدهی</th><th></th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td className="num">{s.phone ?? "-"}</td>
                <td className="num">{s.products}</td>
                <td className="num">{s.leadTimeDays ? `${s.leadTimeDays} روز` : "-"}</td>
                <td className="num">
                  <span className={s.balance > 0 ? "chip warn" : "chip"}>{formatToman(s.balance)}</span>
                </td>
                <td><Link href={`/suppliers/${s.id}`} className="btn">جزئیات و تسویه</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
