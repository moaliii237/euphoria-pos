import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCustomerDetail } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { formatToman } from "@/lib/money";
import { formatJalali, formatJalaliDateTime } from "@/lib/date";
import { digitsEnToFa } from "@/lib/digits";

export const dynamic = "force-dynamic";

const typeFa: Record<string, string> = { retail: "خرده", contractor: "پیمانکار", installer: "نصاب", wholesale: "عمده" };
const statusFa: Record<string, string> = {
  confirmed_paid: "پرداخت‌شده", confirmed_deposit: "نسیه/بیعانه", delivered: "تحویل‌شده",
  quote: "پیش‌فاکتور", returned: "مرجوعی", draft: "پیش‌نویس",
};
const methodFa: Record<string, string> = { cash: "نقد", card: "کارت", transfer: "انتقال", cheque: "چک", credit: "نسیه" };
const kindFa: Record<string, string> = { driver: "حواله راننده", cheque_in: "چک دریافتی", cheque_out: "چک پرداختی", customer: "پیگیری مشتری", note: "یادداشت" };

// Per-customer 360 view: profile + lifetime stats + every invoice, payment, reminder and SMS for
// this customer on one screen. Read-only assembly over data we already own (no schema change).
export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  if (!can((await getSession())?.role, "customers")) redirect("/");
  const { id } = await params;
  const data = await getCustomerDetail(Number(id));
  if (!data) notFound();
  const { customer: c, invoices, payments, reminders, messages, stats } = data;
  const name = [c.firstName, c.lastName].filter(Boolean).join(" ") || c.phone;
  const birth = c.birthJYear && c.birthJMonth && c.birthJDay
    ? digitsEnToFa(`${c.birthJYear}/${String(c.birthJMonth).padStart(2, "0")}/${String(c.birthJDay).padStart(2, "0")}`) : null;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{name}</h1>
          <p className="page-sub">
            <span className="num">{c.phone}</span> · <span className="chip">{typeFa[c.customerType] ?? c.customerType}</span>
            {(c.economicCode || c.nationalId) && <span> · حقوقی</span>}
            {c.city && <span> · {c.city}</span>}
          </p>
        </div>
        <div className="row right">
          <Link href="/customers" className="btn">بازگشت</Link>
          <Link href="/invoices/new" className="btn btn-gold">فاکتور جدید</Link>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 18 }}>
        <Stat label="مجموع خرید" value={formatToman(stats.totalSpent)} gold />
        <Stat label="تعداد خرید" value={digitsEnToFa(String(stats.orderCount))} />
        <Stat label="مانده حساب (بدهی)" value={formatToman(stats.balanceRial)} danger={stats.balanceRial > 0} />
        <Stat label="آخرین خرید" value={stats.lastPurchase ? formatJalali(stats.lastPurchase) : "-"} />
      </div>

      {(birth || c.addressLine) && (
        <div className="card" style={{ marginBottom: 18, fontSize: 14 }}>
          <div className="row" style={{ gap: 28, flexWrap: "wrap" }}>
            {birth && <div><span className="muted">تاریخ تولد: </span><strong className="num">{birth}</strong></div>}
            {c.addressLine && <div><span className="muted">آدرس: </span>{c.addressLine}</div>}
            {c.creditLimitRial > 0 && <div><span className="muted">سقف اعتبار: </span>{formatToman(c.creditLimitRial)}</div>}
          </div>
        </div>
      )}

      <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 18, alignItems: "start" }}>
        <Section title={`فاکتورها (${digitsEnToFa(String(invoices.length))})`}>
          {invoices.length === 0 ? <Empty /> : (
            <table className="table">
              <thead><tr><th>شماره</th><th>تاریخ</th><th>وضعیت</th><th>مبلغ</th></tr></thead>
              <tbody>
                {invoices.map((iv) => (
                  <tr key={iv.id}>
                    <td><Link href={`/invoices/${iv.id}`} className="link num">{iv.invoiceNo}</Link></td>
                    <td className="num">{formatJalali(iv.createdAt)}</td>
                    <td><span className="chip">{statusFa[iv.status] ?? iv.status}</span></td>
                    <td className="num">{formatToman(iv.totalRial)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <Section title={`پرداخت‌ها (${digitsEnToFa(String(payments.length))})`}>
          {payments.length === 0 ? <Empty /> : (
            <table className="table">
              <thead><tr><th>تاریخ</th><th>روش</th><th>مبلغ</th></tr></thead>
              <tbody>
                {payments.map((p, i) => (
                  <tr key={i}>
                    <td className="num">{formatJalaliDateTime(p.at)}</td>
                    <td>{methodFa[p.method] ?? p.method}</td>
                    <td className="num">{formatToman(p.amountRial)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <Section title={`یادآورها و پیگیری‌ها (${digitsEnToFa(String(reminders.length))})`}>
          {reminders.length === 0 ? <Empty /> : (
            <table className="table">
              <thead><tr><th>نوع</th><th>عنوان</th><th>تاریخ</th><th>وضعیت</th></tr></thead>
              <tbody>
                {reminders.map((r) => (
                  <tr key={r.id}>
                    <td><span className="chip">{kindFa[r.kind] ?? r.kind}</span></td>
                    <td>{r.title}</td>
                    <td className="num">{digitsEnToFa(`${r.jyear}/${String(r.jmonth).padStart(2, "0")}/${String(r.jday).padStart(2, "0")}`)}</td>
                    <td>{r.status === "done" ? "انجام‌شده" : "در انتظار"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <Section title={`پیام‌ها (${digitsEnToFa(String(messages.length))})`}>
          {messages.length === 0 ? <Empty /> : (
            <table className="table">
              <thead><tr><th>تاریخ</th><th>کانال</th><th>متن</th></tr></thead>
              <tbody>
                {messages.map((m) => (
                  <tr key={m.id}>
                    <td className="num">{formatJalaliDateTime(m.at)}</td>
                    <td>{m.channel === "sms" ? "پیامک" : m.channel}</td>
                    <td style={{ fontSize: 12.5 }}>{m.body}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
      </div>
    </>
  );
}

function Stat({ label, value, gold, danger }: { label: string; value: string; gold?: boolean; danger?: boolean }) {
  return (
    <div className="card" style={{ padding: "12px 14px" }}>
      <div className="muted" style={{ fontSize: 12.5 }}>{label}</div>
      <div className="num" style={{ fontSize: 18, fontWeight: 800, marginTop: 4, color: gold ? "var(--accent)" : danger ? "#e06666" : undefined }}>{value}</div>
    </div>
  );
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div className="section-title" style={{ padding: "12px 14px", borderBottom: "1px solid var(--border)" }}>{title}</div>
      {children}
    </div>
  );
}
function Empty() { return <p className="muted" style={{ padding: 14 }}>موردی نیست.</p>; }
