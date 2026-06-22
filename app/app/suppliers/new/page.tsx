import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { addSupplier } from "../actions";

export default async function NewSupplierPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!can((await getSession())?.role, "suppliers")) redirect("/");
  const { error } = await searchParams;
  return (
    <>
      <div className="page-head">
        <div><h1 className="page-title">تأمین‌کننده جدید</h1></div>
        <Link href="/suppliers" className="btn right">بازگشت</Link>
      </div>
      {error === "name" && <p className="banner warn" style={{ marginBottom: 14 }}>نام الزامی است.</p>}
      <div className="card">
        <form action={addSupplier} className="form">
          <div className="form-row three">
            <div className="field"><label>نام *</label><input className="input" name="name" required /></div>
            <div className="field"><label>تلفن</label><input className="input num" name="phone" /></div>
            <div className="field"><label>مهلت تحویل (روز)</label><input className="input num" name="leadTimeDays" /></div>
          </div>
          <div className="actions">
            <button type="submit" className="btn btn-gold">ثبت</button>
            <Link href="/suppliers" className="btn">انصراف</Link>
          </div>
        </form>
      </div>
    </>
  );
}
