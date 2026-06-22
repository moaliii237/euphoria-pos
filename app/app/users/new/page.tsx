import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { createUser } from "../actions";

export const dynamic = "force-dynamic";

const ROLE_OPTIONS = [
  { value: "employee", label: "فروشنده" },
  { value: "accountant", label: "حسابدار" },
  { value: "owner", label: "مدیر" },
  { value: "developer", label: "مدیر سیستم" },
];

export default async function NewUserPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await getSession();
  if (!can(session?.role, "users")) redirect("/");
  const { error } = await searchParams;
  // Only the developer (vendor) may offer the "developer" role; owners create staff only.
  const roles = session?.role === "developer" ? ROLE_OPTIONS : ROLE_OPTIONS.filter((r) => r.value !== "developer");

  return (
    <>
      <div className="page-head">
        <div><h1 className="page-title">کاربر جدید</h1><p className="page-sub">یک حساب با نقش مشخص بسازید.</p></div>
        <Link href="/users" className="btn right">بازگشت</Link>
      </div>
      {error === "role" && <p className="banner warn" style={{ marginBottom: 14 }}>این نقش را نمی‌توانید تعیین کنید.</p>}
      {error && error !== "role" && <p className="banner warn" style={{ marginBottom: 14 }}>همه فیلدها لازم است.</p>}
      <div className="card">
        <form action={createUser} className="form">
          <div className="form-row">
            <div className="field"><label>نام نمایشی</label><input className="input" name="displayName" required /></div>
            <div className="field">
              <label>نقش</label>
              <select className="select" name="role" defaultValue="employee">
                {roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="field"><label>نام کاربری</label><input className="input num" name="username" required /></div>
            <div className="field"><label>رمز عبور</label><input className="input" name="password" type="text" required /></div>
          </div>
          <div className="actions">
            <button type="submit" className="btn btn-gold">ثبت کاربر</button>
            <Link href="/users" className="btn">انصراف</Link>
          </div>
        </form>
      </div>
    </>
  );
}
