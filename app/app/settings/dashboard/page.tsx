import Link from "next/link";
import { redirect } from "next/navigation";
import { getSettingsMap } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { saveDashboardPrefs } from "../actions";

export const dynamic = "force-dynamic";

const WIDGETS = [
  { id: "salesboard", label: "هدف و فروش فروشندگان" },
  { id: "calendar", label: "تقویم" },
  { id: "reminders", label: "یادآورهای پیش‌رو" },
  { id: "recent", label: "آخرین فاکتورها" },
  { id: "lowstock", label: "کالاهای نزدیک به اتمام" },
  { id: "customers", label: "بهترین مشتریان و پیگیری بازگشت" },
];

export default async function DashboardSettingsPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  const m = await getSettingsMap();
  const hidden = (m[`dash_${s.uid}`] ?? "").split(",").filter(Boolean);

  return (
    <>
      <div className="page-head">
        <div><h1 className="page-title">شخصی‌سازی داشبورد</h1><p className="page-sub">انتخاب کنید کدام بخش‌ها در صفحه اصلی شما نمایش داده شود.</p></div>
        <Link href="/" className="btn right">بازگشت</Link>
      </div>
      <div className="card" style={{ maxWidth: 520 }}>
        <form action={saveDashboardPrefs} className="form">
          {WIDGETS.map((w) => (
            <div key={w.id} className="row" style={{ justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
              <label htmlFor={`w_${w.id}`}>{w.label}</label>
              <input id={`w_${w.id}`} type="checkbox" name={`w_${w.id}`} defaultChecked={!hidden.includes(w.id)} style={{ width: 18, height: 18, accentColor: "var(--gold)" }} />
            </div>
          ))}
          <div className="actions"><button className="btn btn-gold" type="submit">ذخیره</button></div>
        </form>
      </div>
    </>
  );
}
