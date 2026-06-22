import Link from "next/link";
import { redirect } from "next/navigation";
import { listBrandsWithProducts, listFormats, listSuppliersSimple } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { createProduct } from "./actions";
import { BrandPicker } from "./BrandPicker";

export const dynamic = "force-dynamic";

export default async function NewProductPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!can((await getSession())?.role, "products")) redirect("/");
  const { error } = await searchParams;
  const brands = await listBrandsWithProducts();
  const formats = await listFormats();
  const suppliers = await listSuppliersSimple();

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">کالای جدید</h1>
          <p className="page-sub">یک نام می‌تواند زیر چند برند ثبت شود (هرکدام کالای جدا).</p>
        </div>
        <Link href="/products" className="btn right">بازگشت</Link>
      </div>

      {error && <p className="banner warn" style={{ marginBottom: 14 }}>
        {error === "name" ? "نام کالا الزامی است." : "برند را انتخاب یا وارد کنید."}</p>}

      <div className="card">
        <form action={createProduct} className="form">
          <div className="form-section">مشخصات کالا</div>
          <div className="form-row">
            <div className="field"><label>نام کالا *</label><input className="input" name="name" placeholder="موکا ۶۰x۶۰" required /></div>
            <div className="field">
              <label>دسته</label>
              <select className="select" name="category" defaultValue="tile">
                <option value="tile">کاشی / سرامیک</option>
                <option value="glue">چسب</option>
                <option value="grout">دوغاب / بند کشی</option>
                <option value="accessory">لوازم جانبی</option>
              </select>
            </div>
          </div>

          <BrandPicker brands={brands} />

          <div className="form-section">ابعاد و واحد فروش</div>
          <p className="muted" style={{ fontSize: 12.5, marginTop: -4 }}>
            «متراژ هر کارتن» را برای هر کالا جدا وارد کنید (هر کالا می‌تواند متفاوت باشد). همین عدد است که در حواله، متراژ سفارش را تقسیم بر آن می‌کند و تعداد کارتن را رو به بالا حساب می‌کند.
          </p>
          <div className="form-row three">
            <div className="field">
              <label>سایز</label>
              <select className="select" name="formatId" defaultValue="">
                <option value="">- (برای کاشی) -</option>
                {formats.map((f) => <option key={f.id} value={f.id}>{f.nameFa || f.code}</option>)}
              </select>
            </div>
            <div className="field"><label>تعداد در کارتن</label><input className="input num" name="piecesPerBox" placeholder="4" /></div>
            <div className="field"><label>متراژ هر کارتن (متر مربع)</label><input className="input num" name="boxSqm" placeholder="مثلا 1.44" /></div>
          </div>
          <div className="form-row three">
            <div className="field">
              <label>واحد فروش</label>
              <select className="select" name="sellUnit" defaultValue="sqm">
                <option value="sqm">متر مربع</option>
                <option value="box">کارتن</option>
                <option value="bag">کیسه</option>
                <option value="kg">کیلوگرم</option>
                <option value="piece">عدد</option>
              </select>
            </div>
            <div className="field"><label>قیمت فروش (تومان)</label><input className="input num" name="priceToman" placeholder="120000" /></div>
            <div className="field"><label>قیمت خرید (تومان)</label><input className="input num" name="costToman" placeholder="80000" /></div>
          </div>

          <div className="form-section">مالیات و موجودی اولیه</div>
          <div className="form-row three">
            <div className="field"><label>شناسه کالا (مودیان)</label><input className="input num" name="shenaseKala" placeholder="13 رقم" /></div>
            <div className="field"><label>نرخ مالیات (٪)</label><input className="input num" name="vatPct" defaultValue="10" /></div>
            <div className="field"><label>درجه سایه (V)</label>
              <select className="select" name="shade" defaultValue=""><option value="">-</option>
                <option>V1</option><option>V2</option><option>V3</option><option>V4</option></select>
            </div>
          </div>
          <div className="form-row three">
            <div className="field"><label>موجودی اولیه (کارتن)</label><input className="input num" name="openBoxes" placeholder="0" /></div>
            <div className="field"><label>کد سری تولید</label><input className="input" name="lotCode" placeholder="L24-A01" /></div>
            <div className="field"><label>کالیبر</label><input className="input num" name="caliber" placeholder="6" /></div>
          </div>

          <div className="form-section">تأمین‌کننده (اختیاری)</div>
          <p className="muted" style={{ fontSize: 12.5, marginTop: -4 }}>
            تأمین‌کننده‌ای که این کالا را از او می‌خرید. اگر این تأمین‌کننده کاشی را با نام دیگری می‌شناسد، آن نام را وارد کنید تا روی حواله همان نام چاپ شود. تأمین‌کنندگان بیشتر را بعداً از صفحه کالا اضافه کنید.
          </p>
          <div className="form-row three">
            <div className="field">
              <label>تأمین‌کننده</label>
              <select className="select" name="supplierId" defaultValue="">
                <option value="">- بدون تأمین‌کننده -</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="field"><label>نام کالا نزد تأمین‌کننده</label><input className="input" name="supplierProductName" placeholder="اگر فرق دارد" /></div>
            <div className="field"><label>کد تأمین‌کننده</label><input className="input num" name="supplierSku" /></div>
          </div>

          <div className="actions">
            <button type="submit" className="btn btn-gold">ثبت کالا</button>
            <Link href="/products" className="btn">انصراف</Link>
          </div>
        </form>
      </div>
    </>
  );
}
