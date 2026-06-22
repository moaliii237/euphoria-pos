import Link from "next/link";
import { notFound } from "next/navigation";
import { getInvoiceDetail, getSupplierProductNames, getPrintTemplate } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { formatJalali } from "@/lib/date";
import { PrintButton } from "../../../_components/PrintButton";
import { PrintDoc } from "../../../_components/PrintDoc";
import { DocHead, DocWatermark } from "../../../_components/DocHead";

export const dynamic = "force-dynamic";

const fa = (n: number | string) => String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

// Driver pickup voucher (حواله انبار). NO prices. The driver takes the number to the supplier's
// garage; the garage releases the goods against it.
export default async function DeliveryNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getInvoiceDetail(Number(id));
  if (!data) notFound();
  const { head, lines, delivery } = data;
  const seesCosts = can((await getSession())?.role, "reports");
  const template = await getPrintTemplate("delivery");
  const supplierNames = delivery?.supplierId
    ? await getSupplierProductNames(delivery.supplierId, lines.map((l) => l.productId))
    : new Map<number, string>();
  const hasSupplierNames = supplierNames.size > 0;

  return (
    <>
      <div className="page-head noprint">
        <div><h1 className="page-title">حواله انبار</h1><p className="page-sub">فاکتور {head.invoiceNo}</p></div>
        <div className="row right">
          {seesCosts && <Link href={`/invoices/${id}/delivery/accounting`} className="btn">نسخه حسابداری (با قیمت)</Link>}
          <Link href={`/invoices/${id}/edit`} className="btn">ویرایش</Link>
          <Link href={`/invoices/${id}`} className="btn">رسید فروش</Link>
          <PrintButton />
        </div>
      </div>

      {!delivery ? (
        <div className="banner warn">برای این فاکتور حواله‌ای ثبت نشده است.</div>
      ) : (
        <PrintDoc template={template} maxWidth={820}>
          <DocWatermark />
          <div className="doc-content">
            <DocHead />

            <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", marginBottom: 10 }}>
              <div className="row" style={{ gap: 10, alignItems: "center" }}>
                <span style={{ fontWeight: 800, fontSize: 16 }}>حواله</span>
                <span className="banner warn" style={{ padding: "2px 8px", fontSize: 11 }}>نسخه راننده (بدون قیمت)</span>
              </div>
              <div className="right" style={{ textAlign: "end", fontSize: 13, lineHeight: 1.9 }}>
                <div><span className="muted">تاریخ: </span><span className="num">{fa(formatJalali(head.createdAt))}</span></div>
                <div><span className="muted">شماره حواله: </span><strong className="num" style={{ color: "#c0392b" }}>{fa(delivery.deliveryNo)}</strong></div>
              </div>
            </div>

            {delivery.supplierDeliveryNo && (
              <div className="sup-havale" style={{ marginBottom: 12 }}>
                <b>شماره حواله تأمین‌کننده:</b>
                <strong className="num" style={{ fontSize: 16 }}>{fa(delivery.supplierDeliveryNo)}</strong>
                <span className="muted" style={{ fontSize: 11 }}>(شماره حواله‌ای که از تأمین‌کننده گرفته شده)</span>
              </div>
            )}

            <div className="row" style={{ gap: 28, marginBottom: 14, fontSize: 14, flexWrap: "wrap" }}>
              {delivery.supplierName && <div><span className="muted">انبار / تأمین‌کننده: </span><strong>{delivery.supplierName}</strong></div>}
              {delivery.carrierCompany && <div><span className="muted">شرکت حمل‌ونقل: </span><strong>{delivery.carrierCompany}</strong></div>}
              {delivery.driverName && <div><span className="muted">راننده: </span><strong>{delivery.driverName}</strong></div>}
              {delivery.driverPhone && <div className="num"><span className="muted">تلفن راننده: </span>{fa(delivery.driverPhone)}</div>}
              {delivery.vehiclePlate && <div className="num"><span className="muted">پلاک: </span>{delivery.vehiclePlate}</div>}
              <div><span className="muted">تحویل‌گیرنده: </span>{head.customerName}</div>
            </div>

            <table className="table" style={{ marginBottom: 16 }}>
              <thead><tr><th>ردیف</th><th>شرح کالا</th>{hasSupplierNames && <th>نام نزد تأمین‌کننده</th>}<th>اندازه</th><th>درجه</th><th>متراژ</th><th>تعداد کارتن</th></tr></thead>
              <tbody>
                {lines.map((l, i) => {
                  const isTile = l.boxesOrdered != null;
                  return (
                    <tr key={l.id}>
                      <td className="num">{fa(i + 1)}</td>
                      <td style={{ textAlign: "start" }}>{l.productName}<div className="muted" style={{ fontSize: 11 }}>{l.brandName}</div></td>
                      {hasSupplierNames && <td>{supplierNames.get(l.productId) ?? "-"}</td>}
                      <td>{l.formatCode ?? "-"}</td>
                      <td className="num">۱</td>
                      <td className="num">{isTile ? `${fa(Number(l.sqmOrdered ?? l.qty))} m²` : "-"}</td>
                      <td className="num" style={{ fontWeight: 700, fontSize: 15 }}>
                        {isTile ? `${fa(l.boxesOrdered!)} کارتن` : `${fa(Number(l.qty))} ${l.unitName}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <p className="muted" style={{ fontSize: 12 }}>تعداد کارتن از تقسیم متراژ بر متراژ هر کارتن (رو به بالا) محاسبه شده است. این برگه قیمتی ندارد.</p>

            <div className="row" style={{ justifyContent: "space-between", marginTop: 36, gap: 40, fontSize: 13 }}>
              <div style={{ flex: 1, borderTop: "1px solid var(--border)", paddingTop: 8, textAlign: "center" }} className="muted">امضای انباردار</div>
              <div style={{ flex: 1, borderTop: "1px solid var(--border)", paddingTop: 8, textAlign: "center" }} className="muted">امضای راننده</div>
            </div>

            <div className="doc-foot">EUPHORIA · کاشی و سرامیک · ۰۹۲۲-۴۲۳۳۹۰۶ · ۲۲۳۳۷۸۴۶-۸</div>
          </div>
        </PrintDoc>
      )}
    </>
  );
}
