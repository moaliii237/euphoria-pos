import Link from "next/link";
import { createCustomer } from "./actions";

export default async function NewCustomerPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">مشتری جدید</h1>
          <p className="page-sub">برای فاکتور حقوقی (B2B) شناسه ملی یا کد اقتصادی لازم است.</p>
        </div>
        <Link href="/customers" className="btn right">بازگشت</Link>
      </div>

      {error === "phone" && <p className="banner warn" style={{ marginBottom: 14 }}>شماره تلفن الزامی است.</p>}

      <div className="card">
        <form action={createCustomer} className="form">
          <div className="form-section">اطلاعات پایه</div>
          <div className="form-row">
            <div className="field"><label>نام</label><input className="input" name="firstName" /></div>
            <div className="field"><label>نام خانوادگی</label><input className="input" name="lastName" /></div>
          </div>
          <div className="form-row">
            <div className="field"><label>تلفن *</label><input className="input num" name="phone" placeholder="0912..." required /></div>
            <div className="field">
              <label>نوع مشتری</label>
              <select className="select" name="customerType" defaultValue="retail">
                <option value="retail">خرده</option>
                <option value="contractor">پیمانکار</option>
                <option value="installer">نصاب</option>
                <option value="wholesale">عمده</option>
              </select>
            </div>
          </div>
          <div className="form-row three">
            <div className="field"><label>شهر</label><input className="input" name="city" /></div>
            <div className="field"><label>آدرس</label><input className="input" name="address" /></div>
            <div className="field"><label>تاریخ تولد (شمسی)</label><input className="input num" name="birth" placeholder="1370/03/15" /></div>
          </div>

          <div className="form-section">اطلاعات مالیاتی (برای فاکتور رسمی حقوقی)</div>
          <div className="form-row three">
            <div className="field"><label>کد اقتصادی</label><input className="input num" name="economicCode" /></div>
            <div className="field"><label>شناسه / کد ملی</label><input className="input num" name="nationalId" /></div>
            <div className="field"><label>کد پستی</label><input className="input num" name="postalCode" /></div>
          </div>

          <div className="actions">
            <button type="submit" className="btn btn-gold">ثبت مشتری</button>
            <Link href="/customers" className="btn">انصراف</Link>
          </div>
        </form>
      </div>
    </>
  );
}
