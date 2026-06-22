import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getInvoiceDetail } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { formatToman } from "@/lib/money";
import { formatJalaliDateTime } from "@/lib/date";
import { LogoFull } from "../../../../_components/Logo";
import { PrintButton } from "../../../../_components/PrintButton";

export const dynamic = "force-dynamic";

// Accounting copy of the حواله. Same goods as the driver voucher, but WITH money: per-line buy
// (cost) price, sell price, and the margin, plus totals. This stays internal, only roles that may
// see costs/finance (accountant, owner, developer) can open it; the driver copy never shows prices.
export default async function DeliveryAccountingPage({ params }: { params: Promise<{ id: string }> }) {
  if (!can((await getSession())?.role, "reports")) redirect("/");
  const { id } = await params;
  const data = await getInvoiceDetail(Number(id));
  if (!data) notFound();
  const { head, lines, delivery } = data;

  // Per-line money: cost is the UNIT buy price; lineTotalRial is the net sell total (after discount).
  const rows = lines.map((l) => {
    const qty = Number(l.qty);
    const unitCost = l.costRial ?? 0;
    const buyTotal = Math.round(unitCost * qty);
    const sellTotal = l.lineTotalRial;
    return { ...l, qty, unitCost, buyTotal, sellTotal, profit: sellTotal - buyTotal };
  });
  const totalBuy = rows.reduce((s, r) => s + r.buyTotal, 0);
  const totalSell = rows.reduce((s, r) => s + r.sellTotal, 0);
  const totalProfit = totalSell - totalBuy;
  const marginPct = totalSell > 0 ? Math.round((totalProfit / totalSell) * 100) : 0;

  return (
    <>
      <div className="page-head noprint">
        <div><h1 className="page-title">حواله (نسخه حسابداری)</h1><p className="page-sub">فاکتور {head.invoiceNo} · شامل قیمت خرید و فروش</p></div>
        <div className="row right">
          <Link href={`/invoices/${id}/delivery`} className="btn">نسخه راننده (بدون قیمت)</Link>
          <Link href={`/invoices/${id}`} className="btn">رسید فروش</Link>
          <PrintButton />
        </div>
      </div>

      <div className="card" style={{ maxWidth: 920 }}>
        <div className="row" style={{ alignItems: "flex-start", marginBottom: 18 }}>
          <LogoFull />
          <div className="right" style={{ textAlign: "end" }}>
            <div style={{ fontWeight: 800, fontSize: 17 }}>حواله انبار - نسخه حسابداری</div>
            <div className="num muted" style={{ fontSize: 13 }}>{formatJalaliDateTime(head.createdAt)}</div>
          </div>
        </div>

        <div className="banner warn noprint" style={{ marginBottom: 16 }}>
          این نسخه فقط برای حسابداری است و قیمت خرید و سود را نشان می‌دهد. آن را به راننده ندهید.
        </div>

        <div className="row" style={{ gap: 28, marginBottom: 16, fontSize: 14, flexWrap: "wrap" }}>
          {delivery?.deliveryNo && <div><span className="muted">شماره حواله: </span><strong className="num">{delivery.deliveryNo}</strong></div>}
          {delivery?.supplierName && <div><span className="muted">انبار / تأمین‌کننده: </span><strong>{delivery.supplierName}</strong></div>}
          <div><span className="muted">مشتری: </span>{head.customerName}</div>
        </div>

        <table className="table" style={{ marginBottom: 18 }}>
          <thead>
            <tr>
              <th>کالا</th><th>برند</th><th>سری</th><th>متراژ</th><th>کارتن</th>
              <th>قیمت خرید (واحد)</th><th>قیمت فروش (واحد)</th><th>جمع خرید</th><th>جمع فروش</th><th>سود</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.productName}</td>
                <td>{r.brandName}</td>
                <td className="num">{r.lotCode ?? "-"}</td>
                <td className="num">{r.boxesOrdered != null ? `${Number(r.sqmOrdered ?? r.qty)} m²` : `${r.qty} ${r.unitName}`}</td>
                <td className="num">{r.boxesOrdered != null ? `${r.boxesOrdered} کارتن` : "-"}</td>
                <td className="num">{r.unitCost ? formatToman(r.unitCost) : "-"}</td>
                <td className="num">{formatToman(r.unitPriceRial)}</td>
                <td className="num">{r.unitCost ? formatToman(r.buyTotal) : "-"}</td>
                <td className="num">{formatToman(r.sellTotal)}</td>
                <td className="num" style={{ color: r.profit >= 0 ? "var(--accent)" : "#e06666", fontWeight: 700 }}>
                  {r.unitCost ? formatToman(r.profit) : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="grid" style={{ gridTemplateColumns: "repeat(3, 1fr)", gap: 12, maxWidth: 560, marginInlineStart: "auto" }}>
          <Stat label="جمع خرید" value={formatToman(totalBuy)} />
          <Stat label="جمع فروش" value={formatToman(totalSell)} />
          <Stat label={`سود (${marginPct}٪)`} value={formatToman(totalProfit)} gold />
        </div>

        {totalBuy === 0 && (
          <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>
            قیمت خرید برخی کالاها ثبت نشده است؛ سود فقط برای کالاهایی محاسبه می‌شود که قیمت خرید دارند.
          </p>
        )}
      </div>
    </>
  );
}

function Stat({ label, value, gold }: { label: string; value: string; gold?: boolean }) {
  return (
    <div className="card" style={{ padding: "12px 14px", textAlign: "center" }}>
      <div className="muted" style={{ fontSize: 12.5 }}>{label}</div>
      <div className="num" style={{ fontSize: 17, fontWeight: 800, marginTop: 4, color: gold ? "var(--accent)" : undefined }}>{value}</div>
    </div>
  );
}
