import { login } from "./actions";
import { LogoMark } from "../_components/Logo";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="login-wrap">
      <div className="login-card">
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <LogoMark size={62} />
          <div className="wordmark" style={{ fontSize: 24, fontWeight: 700, letterSpacing: 3, marginTop: 10 }}>EUPHORIA</div>
          <div className="muted" style={{ fontSize: 12 }}>سامانه فروش کاشی و سرامیک</div>
        </div>
        {error && <p className="banner warn" style={{ marginBottom: 12 }}>نام کاربری یا رمز عبور اشتباه است.</p>}
        <form action={login} className="form" style={{ gap: 12 }}>
          <div className="field"><label>نام کاربری</label><input className="input num" name="username" autoFocus required /></div>
          <div className="field"><label>رمز عبور</label><input className="input" name="password" type="password" required /></div>
          <button type="submit" className="btn btn-gold" style={{ justifyContent: "center", padding: 12 }}>ورود</button>
        </form>
        {/* Demo-account hints are shown ONLY in demo mode. A real shop install (SEED_DEMO=false)
            has none of these accounts, so showing them would be misleading and unprofessional. */}
        {process.env.SEED_DEMO !== "false" && (
          <div className="muted" style={{ fontSize: 11.5, marginTop: 16, lineHeight: 2 }}>
            حساب‌های نمونه:<br />
            مدیر: <code className="k">owner</code> / <code className="k">owner1234</code><br />
            فروشنده: <code className="k">foroush</code> / <code className="k">foroush1234</code><br />
            حسابدار: <code className="k">hesab</code> / <code className="k">hesab1234</code>
          </div>
        )}
      </div>
    </div>
  );
}
