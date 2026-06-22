import Link from "next/link";
import { redirect } from "next/navigation";
import { listUsers } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can, ROLE_LABEL } from "@/lib/auth-core";
import { setUserActive } from "./actions";
import { IconPlus } from "../_components/icons";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const session = await getSession();
  if (!can(session?.role, "users")) redirect("/");
  const rows = await listUsers();

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">کاربران</h1>
          <p className="page-sub">سطح دسترسی هر کاربر را مشخص کنید. {rows.length} کاربر.</p>
        </div>
        <Link href="/users/new" className="btn btn-gold right"><IconPlus size={18} /> کاربر جدید</Link>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="table">
          <thead><tr><th>نام</th><th>نام کاربری</th><th>نقش</th><th>وضعیت</th><th></th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>{u.displayName}</td>
                <td className="num">{u.username}</td>
                <td><span className="chip own">{ROLE_LABEL[u.role] ?? u.role}</span></td>
                <td>{u.isActive ? <span className="chip">فعال</span> : <span className="chip warn">غیرفعال</span>}</td>
                <td>
                  {u.id !== session?.uid && (
                    <form action={setUserActive}>
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="active" value={u.isActive ? "0" : "1"} />
                      <button className="btn">{u.isActive ? "غیرفعال کردن" : "فعال کردن"}</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="form-section">سطوح دسترسی</div>
        <ul className="muted" style={{ fontSize: 13, lineHeight: 2, marginTop: 8 }}>
          <li><strong>مدیر سیستم (developer):</strong> دسترسی کامل به همه چیز.</li>
          <li><strong>مدیر (owner):</strong> فروش، کالا و قیمت، مشتری، تأمین‌کننده، گزارش‌ها و سود، مدیریت کاربران.</li>
          <li><strong>حسابدار:</strong> فروش، مشتری، تأمین‌کننده و چک‌ها، گزارش‌ها (بدون مدیریت کاربر).</li>
          <li><strong>فروشنده:</strong> فقط فروش، کالا و مشتری. سود و گزارش‌ها و تأمین‌کننده را نمی‌بیند.</li>
        </ul>
      </div>
    </>
  );
}
