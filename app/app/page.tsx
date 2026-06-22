import Link from "next/link";
import { getDashboard, getRecentInvoices, getAgenda, getSalesBoard, getSettingsMap, getCustomerInsights } from "@/lib/queries";
import { formatToman } from "@/lib/money";
import { formatJalali } from "@/lib/date";
import { digitsEnToFa } from "@/lib/digits";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { SalesBoard } from "./_components/SalesBoard";
import { LiveRefresh } from "./_components/LiveRefresh";
import { Calendar, KINDS } from "./_components/Calendar";
import { markEventDone } from "./calendar/actions";
import {
  IconTile, IconBrand, IconUsers, IconReceipt, IconBox, IconCoins, IconPlus, IconAlert, IconCalendar,
} from "./_components/icons";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ board?: string }> }) {
  const session = await getSession();
  const d = await getDashboard();
  const recent = await getRecentInvoices(8);
  const agenda = await getAgenda();
  const showMoney = can(session?.role, "reports"); // employees do not see money totals
  const period = (await searchParams)?.board === "month" ? "month" : "day";
  const sales = await getSalesBoard(period);
  const settings = await getSettingsMap();
  const businessName = settings.business_name || "Euphoria";
  const hidden = (settings[`dash_${session?.uid}`] ?? "").split(",").filter(Boolean);
  const show = (w: string) => !hidden.includes(w);
  // Best customers + lapsed (win-back) list. Money-sensitive, so only for roles that see money.
  const insights = showMoney && show("customers") ? await getCustomerInsights() : { top: [], lapsed: [] };

  const kpis = [
    { label: "کالاها", value: d.products, icon: <IconTile size={22} /> },
    { label: "برندها", value: d.brands, icon: <IconBrand size={22} /> },
    { label: "مشتریان", value: d.customers, icon: <IconUsers size={22} /> },
    { label: "فاکتورها", value: d.invoices, icon: <IconReceipt size={22} /> },
    { label: "موجودی (کارتن)", value: d.totalBoxes, icon: <IconBox size={22} /> },
  ];

  return (
    <>
      <LiveRefresh topics={["dashboard", "salesboard", "invoices", "stock"]} />
      <div className="page-head">
        <div>
          <h1 className="page-title">داشبورد <span className="accent">{businessName}</span></h1>
          <p className="page-sub">امروز: {formatJalali(new Date())}</p>
        </div>
        <div className="row right">
          <Link href="/settings/dashboard" className="btn">شخصی‌سازی</Link>
          <Link href="/invoices/new" className="btn btn-gold"><IconPlus size={18} /> فاکتور جدید</Link>
        </div>
      </div>

      <div className="grid kpis" style={{ marginBottom: 18 }}>
        {kpis.map((k) => (
          <div key={k.label} className="card kpi">
            <div className="ico">{k.icon}</div>
            <div>
              <div className="label">{k.label}</div>
              <div className="value num">{k.value}</div>
            </div>
          </div>
        ))}
        {showMoney && (
          <div className="card kpi gold">
            <div className="ico"><IconCoins size={22} /></div>
            <div>
              <div className="label">ارزش موجودی انبار</div>
              <div className="value num sm">{formatToman(d.stockValueRial)}</div>
            </div>
          </div>
        )}
      </div>

      {/* daily/monthly sales target + per-employee board */}
      {show("salesboard") && (
        <div style={{ marginBottom: 18 }}>
          <SalesBoard board={sales} isManager={showMoney} meUid={session?.uid} />
        </div>
      )}

      {/* Persian calendar + reminders */}
      {(show("calendar") || show("reminders")) && (
      <div className="grid" style={{ gridTemplateColumns: "1.3fr 1fr", alignItems: "start", marginBottom: 18 }}>
        {show("calendar") && (
        <div className="card">
          <div className="row" style={{ marginBottom: 10 }}>
            <span className="section-title"><IconCalendar size={18} /> تقویم</span>
            <Link href="/calendar/new" className="btn btn-gold right"><IconPlus size={16} /> یادآور جدید</Link>
          </div>
          <Calendar jd={agenda.jd} monthLabel={agenda.monthLabel} daysInMonth={agenda.daysInMonth} firstCol={agenda.firstCol} byDay={agenda.byDay} />
        </div>
        )}
        {show("reminders") && (
        <div className="card">
          <span className="section-title"><IconCalendar size={18} /> یادآورهای پیش‌رو</span>
          {agenda.upcoming.length === 0 ? (
            <p className="muted" style={{ marginTop: 12 }}>یادآوری ثبت نشده. با دکمه «یادآور جدید» اضافه کنید.</p>
          ) : (
            <div className="agenda" style={{ marginTop: 10 }}>
              {agenda.upcoming.map((e) => (
                <div className="agenda-row" key={e.id}>
                  <span className="bar" style={{ background: KINDS[e.kind]?.color ?? "#888" }} />
                  <span className="when num">{digitsEnToFa(`${e.jday}/${e.jmonth}`)}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13.5 }}>{e.title}</div>
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      {KINDS[e.kind]?.label}{e.customerName ? ` · ${e.customerName}` : ""}{e.amountRial ? ` · ${formatToman(e.amountRial)}` : ""}
                    </div>
                  </div>
                  <form action={markEventDone}><input type="hidden" name="id" value={e.id} />
                    <button className="btn" style={{ padding: "4px 10px", fontSize: 12 }}>انجام شد</button></form>
                </div>
              ))}
            </div>
          )}
        </div>
        )}
      </div>
      )}

      {(show("recent") || show("lowstock")) && (
      <div className="grid" style={{ gridTemplateColumns: "1.35fr 1fr", alignItems: "start" }}>
        {show("recent") && (
        <div className="card">
          <div className="row" style={{ marginBottom: 14 }}>
            <span className="section-title"><IconReceipt size={18} /> آخرین فاکتورها</span>
            <Link href="/invoices" className="btn right">همه</Link>
            <Link href="/invoices/new" className="btn btn-primary"><IconPlus size={16} /> جدید</Link>
          </div>
          {recent.length === 0 ? (
            <p className="muted">هنوز فاکتوری ثبت نشده. یک فاکتور جدید ثبت کنید.</p>
          ) : (
            <table className="table">
              <thead><tr><th>شماره</th><th>مشتری</th><th>تاریخ</th><th>مبلغ</th></tr></thead>
              <tbody>
                {recent.map((r) => (
                  <tr key={r.id}>
                    <td className="num"><Link href={`/invoices/${r.id}`} style={{ color: "var(--navy-600)", fontWeight: 600 }}>{r.invoiceNo}</Link></td>
                    <td>{r.customerName}</td>
                    <td className="num">{formatJalali(r.createdAt)}</td>
                    <td className="num">{formatToman(r.totalRial)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        )}

        {show("lowstock") && (
        <div className="card">
          <span className="section-title"><IconAlert size={18} /> کالاهای نزدیک به اتمام</span>
          <p className="muted" style={{ fontSize: 12.5, margin: "6px 0 12px" }}>موجودی ۱۰ کارتن یا کمتر</p>
          {d.lowStock.length === 0 ? (
            <p className="muted">موجودی همه کالاها کافی است.</p>
          ) : (
            <table className="table">
              <thead><tr><th>کالا</th><th>برند</th><th>کارتن</th></tr></thead>
              <tbody>
                {d.lowStock.map((i) => (
                  <tr key={i.skuId}>
                    <td>{i.productName}</td>
                    <td><span className={`chip${i.brandIsOwn ? " own" : ""}`}>{i.brandName}</span></td>
                    <td className="num"><span className="chip warn">{i.totalBoxes}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        )}
      </div>
      )}

      {/* best customers + the ones who bought before but have not come back (a follow-up list) */}
      {showMoney && show("customers") && (
        <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", alignItems: "start", marginTop: 18 }}>
          <div className="card">
            <span className="section-title"><IconUsers size={18} /> بهترین مشتریان</span>
            <p className="muted" style={{ fontSize: 12.5, margin: "6px 0 12px" }}>بیشترین مبلغ خرید</p>
            {insights.top.length === 0 ? <p className="muted">هنوز خریدی ثبت نشده.</p> : (
              <table className="table">
                <thead><tr><th>مشتری</th><th>تعداد خرید</th><th>مجموع خرید</th></tr></thead>
                <tbody>
                  {insights.top.map((c) => (
                    <tr key={c.id}>
                      <td><Link href={`/customers/${c.id}`} className="link">{c.name}</Link></td>
                      <td className="num">{digitsEnToFa(String(c.orders))}</td>
                      <td className="num">{formatToman(c.spent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card">
            <span className="section-title"><IconUsers size={18} /> مشتریانی که برنگشته‌اند</span>
            <p className="muted" style={{ fontSize: 12.5, margin: "6px 0 12px" }}>قبلاً خرید کرده‌اند ولی مدتی است نیامده‌اند، برای پیگیری</p>
            {insights.lapsed.length === 0 ? <p className="muted">همه مشتریان به‌تازگی خرید کرده‌اند.</p> : (
              <table className="table">
                <thead><tr><th>مشتری</th><th>آخرین خرید</th><th>مجموع خرید</th></tr></thead>
                <tbody>
                  {insights.lapsed.map((c) => (
                    <tr key={c.id}>
                      <td><Link href={`/customers/${c.id}`} className="link">{c.name}</Link></td>
                      <td className="num">{digitsEnToFa(String(c.daysSince))} روز پیش</td>
                      <td className="num">{formatToman(c.spent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </>
  );
}
