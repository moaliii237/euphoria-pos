import Link from "next/link";
import { redirect } from "next/navigation";
import { getReportData } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { formatToman } from "@/lib/money";
import { jalaliTodayParts, jalaliToDate, parseJalali, formatJalali } from "@/lib/date";
import { VBars, HBars } from "../_components/Charts";
import { IconReceipt, IconCoins, IconUsers, IconBrand } from "../_components/icons";
import { ReportExport } from "./ReportExport";
import { PrintButton } from "../_components/PrintButton";

export const dynamic = "force-dynamic";

// million-Toman short label, e.g. "۴.۲م"
const tM = (rial: number) => `${(rial / 1e7).toLocaleString("fa-IR", { maximumFractionDigits: 1 })}م`;

function Delta({ v }: { v: number }) {
  if (!v) return null;
  return <span className={`delta ${v >= 0 ? "up" : "down"}`}>{v >= 0 ? "▲" : "▼"} {Math.abs(v)}%</span>;
}

const PRESETS: { key: string; label: string }[] = [
  { key: "all", label: "کل دوره" },
  { key: "month", label: "این ماه" },
  { key: "last", label: "ماه قبل" },
  { key: "quarter", label: "سه ماه اخیر" },
  { key: "year", label: "امسال" },
];

// Turn a preset (or a custom Jalali from/to) into a Gregorian date range + a human label.
function resolveRange(preset: string, from?: string, to?: string): { range?: { from: Date; to: Date }; label: string } {
  const t = jalaliTodayParts();
  const monthStart = (jy: number, jm: number) => jalaliToDate(jy, jm, 1);
  const now = new Date();
  if (preset === "custom" && from && to) {
    const f = parseJalali(from), tp = parseJalali(to);
    if (f && tp) {
      const start = jalaliToDate(f.jy, f.jm, f.jd);
      const end = new Date(jalaliToDate(tp.jy, tp.jm, tp.jd).getTime() + 86400000 - 1);
      return { range: { from: start, to: end }, label: `${formatJalali(start)} تا ${formatJalali(jalaliToDate(tp.jy, tp.jm, tp.jd))}` };
    }
  }
  if (preset === "month") return { range: { from: monthStart(t.jy, t.jm), to: now }, label: "این ماه" };
  if (preset === "last") {
    const pm = t.jm === 1 ? { jy: t.jy - 1, jm: 12 } : { jy: t.jy, jm: t.jm - 1 };
    return { range: { from: monthStart(pm.jy, pm.jm), to: new Date(monthStart(t.jy, t.jm).getTime() - 1) }, label: "ماه قبل" };
  }
  if (preset === "quarter") {
    let m = t.jm - 2, y = t.jy; while (m < 1) { m += 12; y -= 1; }
    return { range: { from: monthStart(y, m), to: now }, label: "سه ماه اخیر" };
  }
  if (preset === "year") return { range: { from: jalaliToDate(t.jy, 1, 1), to: now }, label: "امسال" };
  return { label: "کل دوره" };
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ preset?: string; from?: string; to?: string }> }) {
  if (!can((await getSession())?.role, "reports")) redirect("/");
  const sp = await searchParams;
  const preset = sp.preset || "all";
  const { range, label } = resolveRange(preset, sp.from, sp.to);
  const { kpis, monthly, brands, topCustomers } = await getReportData(range);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">گزارش‌ها <span className="accent">مدیریت</span></h1>
          <p className="page-sub">عملکرد فروش، سود و زیان و رتبه‌بندی مشتریان. دوره: {label}</p>
        </div>
        <div className="row right noprint">
          <ReportExport period={label} monthly={monthly} brands={brands} topCustomers={topCustomers} />
          <PrintButton />
        </div>
      </div>

      {/* date-range filter */}
      <div className="card noprint" style={{ marginBottom: 16 }}>
        <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {PRESETS.map((p) => (
            <Link key={p.key} href={`/reports?preset=${p.key}`} className={`btn${preset === p.key ? " btn-gold" : ""}`} style={{ padding: "6px 12px" }}>{p.label}</Link>
          ))}
          <form action="/reports" className="row" style={{ gap: 8, marginInlineStart: "auto", alignItems: "center" }}>
            <input type="hidden" name="preset" value="custom" />
            <span className="muted" style={{ fontSize: 13 }}>از</span>
            <input className="input num" name="from" placeholder="1405/01/01" defaultValue={sp.from} style={{ width: 130 }} />
            <span className="muted" style={{ fontSize: 13 }}>تا</span>
            <input className="input num" name="to" placeholder="1405/03/31" defaultValue={sp.to} style={{ width: 130 }} />
            <button className="btn" type="submit">اعمال</button>
          </form>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid kpis" style={{ marginBottom: 16 }}>
        <div className="card kpi"><div className="ico"><IconReceipt size={22} /></div>
          <div><div className="label">تعداد فروش</div><div className="value num">{kpis.sales}</div></div></div>
        <div className="card kpi gold"><div className="ico"><IconCoins size={22} /></div>
          <div><div className="label">مبلغ کل فروش</div><div className="value num sm">{formatToman(kpis.amount)}</div>
            <Delta v={kpis.amountDelta} /></div></div>
        <div className="card kpi"><div className="ico"><IconCoins size={22} /></div>
          <div><div className="label">سود</div><div className="value num sm" style={{ color: "var(--good)" }}>{formatToman(kpis.profit)}</div>
            <Delta v={kpis.profitDelta} /></div></div>
        <div className="card kpi"><div className="ico"><IconUsers size={22} /></div>
          <div><div className="label">مشتریان خریدار</div><div className="value num">{kpis.customers}</div></div></div>
      </div>

      {/* monthly charts */}
      <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 16 }}>
        <div className="card">
          <div className="section-title" style={{ marginBottom: 10 }}><IconCoins size={18} /> مبلغ فروش ماهانه (میلیون تومان)</div>
          <VBars data={monthly.map((m, i) => ({ label: m.label, value: m.amount, display: tM(m.amount), highlight: i === monthly.length - 1 }))} />
        </div>
        <div className="card">
          <div className="section-title" style={{ marginBottom: 10 }}><IconCoins size={18} /> سود ماهانه (میلیون تومان)</div>
          <VBars gold data={monthly.map((m) => ({ label: m.label, value: m.profit, display: tM(m.profit) }))} />
        </div>
        <div className="card">
          <div className="section-title" style={{ marginBottom: 10 }}><IconReceipt size={18} /> تعداد فاکتور ماهانه</div>
          <VBars data={monthly.map((m, i) => ({ label: m.label, value: m.sales, display: String(m.sales), highlight: i === monthly.length - 1 }))} />
        </div>
        <div className="card">
          <div className="section-title" style={{ marginBottom: 10 }}><IconUsers size={18} /> مشتریان فعال ماهانه</div>
          <VBars data={monthly.map((m) => ({ label: m.label, value: m.activeCustomers, display: String(m.activeCustomers) }))} />
        </div>
      </div>

      {/* brand sales + top customers */}
      <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", alignItems: "start" }}>
        <div className="card">
          <div className="section-title" style={{ marginBottom: 14 }}><IconBrand size={18} /> فروش بر اساس برند</div>
          <HBars data={brands.map((b) => ({ label: b.brand, value: b.amount, display: tM(b.amount) }))} />
          <table className="table" style={{ marginTop: 14 }}>
            <thead><tr><th>برند</th><th>فروش</th><th>سود</th><th>متراژ</th></tr></thead>
            <tbody>
              {brands.map((b) => (
                <tr key={b.brand}>
                  <td>{b.brand}</td>
                  <td className="num">{formatToman(b.amount)}</td>
                  <td className="num" style={{ color: "var(--good)" }}>{formatToman(b.profit)}</td>
                  <td className="num">{Math.round(b.qty)} m²</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="section-title" style={{ marginBottom: 14 }}><IconUsers size={18} /> مشتریان برتر</div>
          <table className="table">
            <thead><tr><th>#</th><th>مشتری</th><th>تعداد خرید</th><th>مبلغ کل</th></tr></thead>
            <tbody>
              {topCustomers.map((c) => (
                <tr key={c.rank}>
                  <td><span className={`chip${c.rank === 1 ? " own" : ""}`}>{c.rank}</span></td>
                  <td>{c.name}</td>
                  <td className="num">{c.orders}</td>
                  <td className="num">{formatToman(c.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
