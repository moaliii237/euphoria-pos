import Link from "next/link";
import { redirect } from "next/navigation";
import { getPrintTemplates } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/auth-core";
import { uploadTemplate, setTemplatePrefs, removeTemplate } from "./actions";

export const dynamic = "force-dynamic";

const DOCS = [
  { type: "invoice", label: "فاکتور / رسید فروش" },
  { type: "delivery", label: "حواله انبار" },
];

const errFa: Record<string, string> = {
  type: "نوع سند نامعتبر است.", file: "فایلی انتخاب نشد.", image: "فقط فایل تصویری مجاز است.", size: "حجم فایل بیش از حد است (حداکثر ۳ مگابایت).",
};

export default async function PrintSettingsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!can((await getSession())?.role, "settings")) redirect("/");
  const { error } = await searchParams;
  const templates = await getPrintTemplates();
  const byType = new Map(templates.map((t) => [t.docType, t]));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">سربرگ و قالب چاپ</h1>
          <p className="page-sub">نمونه فرم خودتان را بارگذاری کنید تا اطلاعات روی همان سربرگ چاپ شود.</p>
        </div>
        <Link href="/settings" className="btn right">بازگشت به تنظیمات</Link>
      </div>

      {error && <p className="banner warn" style={{ marginBottom: 14 }}>{errFa[error] ?? "خطا در بارگذاری."}</p>}

      <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 18, alignItems: "start" }}>
        {DOCS.map((doc) => {
          const t = byType.get(doc.type);
          return (
            <div key={doc.type} className="card">
              <div className="section-title" style={{ marginBottom: 12 }}>{doc.label}</div>

              {t?.imageData ? (
                <div style={{ marginBottom: 12 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.imageData} alt="سربرگ" style={{ maxWidth: "100%", maxHeight: 280, border: "1px solid var(--border)", borderRadius: 8, display: "block" }} />
                  <p className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                    وضعیت: {t.enabled ? "فعال (روی چاپ اعمال می‌شود)" : "غیرفعال"}
                  </p>
                </div>
              ) : (
                <p className="muted" style={{ marginBottom: 12 }}>هنوز سربرگی بارگذاری نشده. بدون سربرگ، چاپ ساده و سفید است.</p>
              )}

              <form action={uploadTemplate} className="form">
                <input type="hidden" name="docType" value={doc.type} />
                <div className="field">
                  <label>بارگذاری تصویر سربرگ (PNG یا JPG)</label>
                  <input className="input" type="file" name="file" accept="image/png,image/jpeg,image/webp" required />
                </div>
                <div className="actions"><button className="btn btn-gold" type="submit">{t?.imageData ? "جایگزینی سربرگ" : "بارگذاری سربرگ"}</button></div>
              </form>

              {t?.imageData && (
                <>
                  <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "14px 0" }} />
                  <form action={setTemplatePrefs} className="form">
                    <input type="hidden" name="docType" value={doc.type} />
                    <label className="row" style={{ gap: 8, fontSize: 13 }}>
                      <input type="checkbox" name="enabled" defaultChecked={t.enabled} style={{ width: 16, height: 16, accentColor: "var(--gold)" }} />
                      روی چاپ این سند اعمال شود
                    </label>
                    <div className="form-row" style={{ marginTop: 8 }}>
                      <div className="field"><label>فاصله از بالا (میلی‌متر) - برای رد شدن از سربرگ</label><input className="input num" name="topMm" defaultValue={t.topMm} /></div>
                      <div className="field"><label>فاصله از پایین (میلی‌متر) - برای رد شدن از پاورقی</label><input className="input num" name="bottomMm" defaultValue={t.bottomMm} /></div>
                    </div>
                    <div className="actions">
                      <button className="btn btn-gold" type="submit">ذخیره تنظیمات</button>
                    </div>
                  </form>
                  <form action={removeTemplate} style={{ marginTop: 8 }}>
                    <input type="hidden" name="docType" value={doc.type} />
                    <button className="btn btn-danger" type="submit">حذف سربرگ</button>
                  </form>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="card" style={{ marginTop: 18, fontSize: 13 }}>
        <div className="section-title" style={{ marginBottom: 8 }}>راهنما</div>
        <ul style={{ margin: 0, paddingInlineStart: 18, lineHeight: 2 }}>
          <li>تصویر سربرگ باید به اندازه یک برگه A4 (عمودی) طراحی شده باشد تا چاپ مرتب باشد.</li>
          <li>«فاصله از بالا» را آنقدر زیاد کنید که جدول کالاها زیر لوگو/عنوان سربرگ شما بیفتد.</li>
          <li>برای دیدن نتیجه، یک فاکتور را باز کنید و «چاپ» را بزنید (یا پیش‌نمایش چاپ مرورگر).</li>
        </ul>
      </div>
    </>
  );
}
