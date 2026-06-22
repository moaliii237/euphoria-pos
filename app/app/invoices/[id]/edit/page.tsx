import Link from "next/link";
import { notFound } from "next/navigation";
import { getInvoiceDetail, listSuppliersSimple } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { updateDelivery, voidInvoice } from "./actions";

export const dynamic = "force-dynamic";

// Fix the حواله / transport details of a sale, or void-and-redo the whole sale. Full line editing
// (quantities/prices) is done by voiding and creating a fresh فاکتور, so stock & accounting can
// never drift out of sync.
export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getInvoiceDetail(Number(id));
  if (!data) notFound();
  const { head, delivery } = data;
  const suppliers = await listSuppliersSimple();
  const canVoid = can((await getSession())?.role, "reports");

  return (
    <>
      <div className="page-head">
        <div><h1 className="page-title">ویرایش فاکتور</h1><p className="page-sub">فاکتور {head.invoiceNo} · {head.customerName}</p></div>
        <Link href={`/invoices/${id}`} className="btn">بازگشت به رسید</Link>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "1fr 320px", alignItems: "start", gap: 18 }}>
        <div className="card">
          <div className="form-section" style={{ marginBottom: 12 }}>حواله انبار و حمل‌ونقل</div>
          <form action={updateDelivery} className="grid" style={{ gap: 10 }}>
            <input type="hidden" name="invoiceId" value={head.id} />
            <label className="muted" style={{ fontSize: 13 }}>انبار / تأمین‌کننده</label>
            <select name="supplierId" className="select" defaultValue={delivery?.supplierId ?? ""}>
              <option value="">انتخاب نشده</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <label className="muted" style={{ fontSize: 13 }}>شماره حواله تأمین‌کننده</label>
            <input name="supplierDeliveryNo" className="input" defaultValue={delivery?.supplierDeliveryNo ?? ""} placeholder="شماره حواله‌ای که از تأمین‌کننده گرفته‌اید" />
            <label className="muted" style={{ fontSize: 13 }}>شرکت حمل‌ونقل</label>
            <input name="carrierCompany" className="input" defaultValue={delivery?.carrierCompany ?? ""} />
            <label className="muted" style={{ fontSize: 13 }}>نام راننده</label>
            <input name="driverName" className="input" defaultValue={delivery?.driverName ?? ""} />
            <div className="row" style={{ gap: 10 }}>
              <div style={{ flex: 1 }}>
                <label className="muted" style={{ fontSize: 13 }}>تلفن راننده</label>
                <input name="driverPhone" className="input num" defaultValue={delivery?.driverPhone ?? ""} />
              </div>
              <div style={{ flex: 1 }}>
                <label className="muted" style={{ fontSize: 13 }}>پلاک خودرو</label>
                <input name="vehiclePlate" className="input num" defaultValue={delivery?.vehiclePlate ?? ""} />
              </div>
            </div>
            <button className="btn btn-gold" type="submit" style={{ marginTop: 6, justifyContent: "center", padding: 12 }}>ذخیره تغییرات حواله</button>
          </form>
        </div>

        <div className="card">
          <div className="form-section" style={{ marginBottom: 10 }}>اصلاح اقلام فاکتور</div>
          <p className="muted" style={{ fontSize: 13, lineHeight: 2 }}>
            برای تغییر کالاها، مقدار یا قیمت، فاکتور را باطل کنید تا کالا به انبار برگردد و حساب‌ها اصلاح شود، سپس فاکتور تازه ثبت کنید.
          </p>
          {canVoid ? (
            <form action={voidInvoice} style={{ marginTop: 8 }}>
              <input type="hidden" name="invoiceId" value={head.id} />
              <button className="btn btn-danger" type="submit" style={{ width: "100%", justifyContent: "center", padding: 11 }}>
                باطل کردن فاکتور و برگشت کالا به انبار
              </button>
            </form>
          ) : (
            <p className="banner warn" style={{ marginTop: 8, fontSize: 12.5 }}>باطل کردن فاکتور فقط توسط مدیر یا حسابدار امکان‌پذیر است.</p>
          )}
          <Link href="/invoices/new" className="btn" style={{ width: "100%", justifyContent: "center", marginTop: 10 }}>ثبت فاکتور جدید</Link>
        </div>
      </div>
    </>
  );
}
