import Link from "next/link";
import { listCustomers } from "@/lib/queries";
import { addEvent } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const customers = await listCustomers();

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">یادآور جدید</h1>
          <p className="page-sub">تحویل راننده، سررسید چک، یا پیگیری مشتری را روی تقویم ثبت کنید.</p>
        </div>
        <Link href="/" className="btn right">بازگشت</Link>
      </div>

      {error && <p className="banner warn" style={{ marginBottom: 14 }}>عنوان و تاریخ (شمسی) لازم است.</p>}

      <div className="card">
        <form action={addEvent} className="form">
          <div className="form-row">
            <div className="field">
              <label>نوع</label>
              <select className="select" name="kind" defaultValue="driver">
                <option value="driver">تحویل و راننده</option>
                <option value="cheque_in">چک دریافتی (پول می‌گیریم)</option>
                <option value="cheque_out">چک پرداختی (پول می‌دهیم)</option>
                <option value="customer">پیگیری مشتری</option>
                <option value="note">یادداشت</option>
              </select>
            </div>
            <div className="field"><label>تاریخ (شمسی) *</label><input className="input num" name="date" placeholder="1405/04/10" required /></div>
          </div>
          <div className="field"><label>عنوان *</label><input className="input" name="title" placeholder="مثلا: تحویل کاشی موکا به انبار" required /></div>
          <div className="form-row">
            <div className="field"><label>مبلغ چک (تومان، اختیاری)</label><input className="input num" name="amountToman" /></div>
            <div className="field">
              <label>مشتری مرتبط (اختیاری)</label>
              <select className="select" name="customerId" defaultValue="">
                <option value="">-</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{[c.firstName, c.lastName].filter(Boolean).join(" ") || c.phone}</option>)}
              </select>
            </div>
          </div>
          <div className="field"><label>توضیح</label><input className="input" name="note" /></div>
          <div className="actions">
            <button type="submit" className="btn btn-gold">ثبت یادآور</button>
            <Link href="/" className="btn">انصراف</Link>
          </div>
        </form>
      </div>
    </>
  );
}
