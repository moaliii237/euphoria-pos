import Link from "next/link";
import { formatToman } from "@/lib/money";
import { IconCoins } from "./icons";

interface Seller { id: number; name: string; count: number; amount: number }
export interface BoardData { period: "day" | "month"; total: number; count: number; target: number; progress: number; sellers: Seller[] }

// Daily/monthly sales target + live per-employee scoreboard. Managers see everyone + the target;
// an employee sees only their own number.
export function SalesBoard({ board, isManager, meUid }: { board: BoardData; isManager: boolean; meUid?: number }) {
  const isDay = board.period === "day";
  const toggle = (
    <div className="seg">
      <Link href="/?board=day" className={`seg-btn${isDay ? " active" : ""}`}>امروز</Link>
      <Link href="/?board=month" className={`seg-btn${!isDay ? " active" : ""}`}>این ماه</Link>
    </div>
  );

  if (!isManager) {
    const me = board.sellers.find((s) => s.id === meUid);
    return (
      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          <span className="section-title"><IconCoins size={18} /> فروش من ({isDay ? "امروز" : "این ماه"})</span>
          <span className="right">{toggle}</span>
        </div>
        <div className="kpi gold" style={{ gap: 14 }}>
          <div className="ico"><IconCoins size={22} /></div>
          <div>
            <div className="label">مبلغ فروش من</div>
            <div className="value num sm">{formatToman(me?.amount ?? 0)}</div>
          </div>
        </div>
        <div className="muted num" style={{ marginTop: 8, fontSize: 13 }}>{me?.count ?? 0} فاکتور</div>
      </div>
    );
  }

  const max = Math.max(1, ...board.sellers.map((s) => s.amount));
  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 14 }}>
        <span className="section-title"><IconCoins size={18} /> هدف فروش {isDay ? "امروز" : "این ماه"}</span>
        <span className="right">{toggle}</span>
      </div>

      <div className="row" style={{ justifyContent: "space-between", fontSize: 14, marginBottom: 7 }}>
        <span className="num">{formatToman(board.total)} <span className="muted">از {formatToman(board.target)}</span></span>
        <strong style={{ color: board.progress >= 100 ? "var(--good)" : "var(--gold)", fontSize: 16 }}>{board.progress}%</strong>
      </div>
      <div className="progress"><div className="progress-fill" style={{ width: `${board.progress}%` }} /></div>

      <div style={{ marginTop: 18 }}>
        <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>فروش هر فروشنده ({board.count} فاکتور)</div>
        {board.sellers.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>در این بازه فروشی ثبت نشده.</p>
        ) : (
          <div className="grid" style={{ gap: 12 }}>
            {board.sellers.map((s, i) => (
              <div className="row" key={s.id} style={{ gap: 11 }}>
                <span className="chip own" style={{ minWidth: 24, textAlign: "center" }}>{i + 1}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13.5 }}>{s.name}</div>
                  <div className="hbar-track" style={{ marginTop: 5, height: 8 }}>
                    <div className="hbar-fill" style={{ width: `${Math.round((s.amount / max) * 100)}%` }} />
                  </div>
                </div>
                <div style={{ textAlign: "end" }}>
                  <div className="num" style={{ fontWeight: 600, fontSize: 13 }}>{formatToman(s.amount)}</div>
                  <div className="muted num" style={{ fontSize: 11 }}>{s.count} فاکتور</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
