import Link from "next/link";
import { redirect } from "next/navigation";
import { getSettingsMap } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { saveSettings } from "./actions";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  if (!can((await getSession())?.role, "settings")) redirect("/");
  const m = await getSettingsMap();
  const dailyToman = m.daily_target_rial ? Math.round(Number(m.daily_target_rial) / 10) : "";
  const monthlyToman = m.monthly_target_rial ? Math.round(Number(m.monthly_target_rial) / 10) : "";

  return (
    <>
      <div className="page-head">
        <div><h1 className="page-title">تنظیمات</h1><p className="page-sub">نام کسب‌وکار و اهداف فروش.</p></div>
        <Link href="/settings/print" className="btn right">سربرگ و قالب چاپ</Link>
      </div>
      <div className="card" style={{ maxWidth: 640 }}>
        <form action={saveSettings} className="form">
          <div className="form-section">کسب‌وکار</div>
          <div className="field"><label>نام فروشگاه / کسب‌وکار</label>
            <input className="input" name="businessName" defaultValue={m.business_name ?? "Euphoria"} /></div>
          <div className="form-section">اهداف فروش</div>
          <div className="form-row">
            <div className="field"><label>هدف فروش روزانه (تومان)</label><input className="input num" name="dailyTarget" defaultValue={String(dailyToman)} /></div>
            <div className="field"><label>هدف فروش ماهانه (تومان)</label><input className="input num" name="monthlyTarget" defaultValue={String(monthlyToman)} /></div>
          </div>
          <div className="actions"><button className="btn btn-gold" type="submit">ذخیره</button></div>
        </form>
      </div>
    </>
  );
}
