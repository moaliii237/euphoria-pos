import Link from "next/link";
import { notFound } from "next/navigation";
import { getInvoiceDetail, getPrintTemplate } from "@/lib/queries";
import { formatToman } from "@/lib/money";
import { formatJalali } from "@/lib/date";
import { PrintButton } from "../../_components/PrintButton";
import { PrintDoc } from "../../_components/PrintDoc";
import { DocHead, DocWatermark } from "../../_components/DocHead";

export const dynamic = "force-dynamic";

const payFa: Record<string, string> = { cash: "نقد", card: "کارت", transfer: "انتقال", credit: "نسیه", cheque: "چک" };
const fa = (n: number | string) => String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getInvoiceDetail(Number(id));
  if (!data) notFound();
  const { head, lines, tax, payment, delivery } = data;
  const template = await getPrintTemplate("invoice");
  const hasCarrier = Boolean(delivery && (delivery.carrierCompany || delivery.driverName || delivery.driverPhone || delivery.vehiclePlate));
  const balance = head.totalRial - (head.paidRial ?? 0);

  return (
    <>
      <div className="page-head noprint">
        <div><h1 className="page-title">رسید فروش</h1><p className="page-sub">فاکتور {head.invoiceNo}</p></div>
        <div className="row right">
          <Link href={`/invoices/${id}/edit`} className="btn">ویرایش</Link>
          <Link href="/invoices/new" className="btn">فاکتور جدید</Link>
          {delivery && <Link href={`/invoices/${id}/delivery`} className="btn">حواله راننده</Link>}
          <PrintButton />
        </div>
      </div>

      <PrintDoc template={template} maxWidth={820}>
        <DocWatermark />
        <div className="doc-content">
          <DocHead />

          <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", marginBottom: 10 }}>
            <div style={{ fontWeight: 800, fontSize: 16 }}>فاکتور فروش</div>
            <div className="right" style={{ textAlign: "end", fontSize: 13, lineHeight: 1.9 }}>
              <div><span className="muted">تاریخ: </span><span className="num">{fa(formatJalali(head.createdAt))}</span></div>
              <div><span className="muted">شماره فاکتور: </span><strong className="num" style={{ color: "#c0392b" }}>{fa(head.invoiceNo)}</strong></div>
            </div>
          </div>

          <div style={{ marginBottom: 12, fontSize: 14, lineHeight: 2 }}>
            <span className="muted">نام خریدار: </span><strong>{head.customerName}</strong>
            {head.customerPhone && <>　<span className="muted">تلفن: </span><span className="num">{fa(head.customerPhone)}</span></>}
            {payment && <>　<span className="muted">پرداخت: </span>{payFa[payment.method] ?? payment.method}</>}
            {head.customerAddress && <div><span className="muted">آدرس: </span>{head.customerAddress}</div>}
          </div>

          <table className="table" style={{ marginBottom: 14 }}>
            <thead><tr><th>ردیف</th><th>شرح کالا</th><th>اندازه</th><th>درجه</th><th>مقدار</th><th>قیمت واحد</th><th>مبلغ کل</th></tr></thead>
            <tbody>
              {lines.map((l, i) => {
                const gross = Math.round(Number(l.unitPriceRial) * Number(l.qty));
                return (
                  <tr key={l.id}>
                    <td className="num">{fa(i + 1)}</td>
                    <td style={{ textAlign: "start" }}>{l.productName}<div className="muted" style={{ fontSize: 11 }}>{l.brandName}</div></td>
                    <td>{l.formatCode ?? "-"}</td>
                    <td className="num">۱</td>
                    <td className="num">{fa(Number(l.qty))} {l.unitName}</td>
                    <td className="num">{formatToman(l.unitPriceRial)}</td>
                    <td className="num">{formatToman(gross)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div style={{ maxWidth: 320, marginInlineStart: "auto" }}>
            <Row label="جمع کل" value={formatToman(head.subtotalRial)} />
            {head.discountRial > 0 && <Row label="تخفیف" value={formatToman(head.discountRial)} />}
            <Row label="مالیات بر ارزش افزوده" value={formatToman(head.vatRial)} />
            <div className="row" style={{ fontWeight: 800, color: "var(--navy-700)", fontSize: 17, paddingTop: 8, borderTop: "2px solid var(--gold)" }}>
              <span>قابل پرداخت</span><span className="num right">{formatToman(head.totalRial)}</span>
            </div>
            {balance > 0 && (
              <>
                <Row label="پرداخت‌شده / بیعانه" value={formatToman(head.paidRial ?? 0)} />
                <div className="row" style={{ fontWeight: 800, color: "#c0392b", fontSize: 15, paddingTop: 4 }}>
                  <span>مانده خالص</span><span className="num right">{formatToman(balance)}</span>
                </div>
              </>
            )}
          </div>

          <div className="banner gold" style={{ marginTop: 16 }}>
            شناسه مالیاتی (مودیان): <span className="num">{tax?.taxid ?? "در انتظار"}</span>
            {tax?.status ? ` · وضعیت: ${tax.status}` : ""}
          </div>

          {delivery && (
            <div className="banner info" style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <span>حواله انبار:</span>
              <strong className="num" style={{ fontSize: 16, color: "var(--navy-700)" }}>{fa(delivery.deliveryNo)}</strong>
              {delivery.supplierDeliveryNo && <span>· شماره تأمین‌کننده: <strong className="num">{fa(delivery.supplierDeliveryNo)}</strong></span>}
              {delivery.supplierName && <span>· انبار: {delivery.supplierName}</span>}
              <Link href={`/invoices/${id}/delivery`} className="btn noprint" style={{ marginInlineStart: "auto" }}>چاپ حواله راننده</Link>
            </div>
          )}

          {hasCarrier && (
            <div className="ship-box" style={{ marginTop: 14 }}>
              <div className="section-title" style={{ marginBottom: 8, fontSize: 13 }}>حمل‌ونقل</div>
              <div className="row" style={{ gap: 28, flexWrap: "wrap", fontSize: 14 }}>
                {delivery!.carrierCompany && <div><span className="muted">شرکت حمل‌ونقل: </span><strong>{delivery!.carrierCompany}</strong></div>}
                {delivery!.driverName && <div><span className="muted">راننده: </span><strong>{delivery!.driverName}</strong></div>}
                {delivery!.driverPhone && <div className="num"><span className="muted">تلفن: </span>{fa(delivery!.driverPhone)}</div>}
                {delivery!.vehiclePlate && <div className="num"><span className="muted">پلاک: </span>{delivery!.vehiclePlate}</div>}
              </div>
            </div>
          )}

          <div className="row" style={{ justifyContent: "space-between", marginTop: 34, gap: 40, fontSize: 13 }}>
            <div style={{ flex: 1, borderTop: "1px solid var(--border)", paddingTop: 8, textAlign: "center" }} className="muted">امضای فروشنده</div>
            <div style={{ flex: 1, borderTop: "1px solid var(--border)", paddingTop: 8, textAlign: "center" }} className="muted">امضای خریدار</div>
          </div>

          <div className="doc-foot">EUPHORIA · کاشی و سرامیک · ۰۹۲۲-۴۲۳۳۹۰۶ · ۲۲۳۳۷۸۴۶-۸</div>
        </div>
      </PrintDoc>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="row" style={{ padding: "4px 0" }}><span className="muted">{label}</span><span className="num right">{value}</span></div>;
}
