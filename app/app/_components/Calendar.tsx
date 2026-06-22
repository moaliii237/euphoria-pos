import { digitsEnToFa } from "@/lib/digits";
import type { AgendaItem } from "@/lib/queries";

// Reminder kinds shown on the calendar, with their color + Persian label.
export const KINDS: Record<string, { label: string; color: string }> = {
  driver: { label: "تحویل و راننده", color: "#16285c" },
  cheque_in: { label: "چک دریافتی", color: "#1f7a4d" },
  cheque_out: { label: "چک پرداختی", color: "#b23a2c" },
  customer: { label: "پیگیری مشتری", color: "#c9a24b" },
  note: { label: "یادداشت", color: "#6b7286" },
};

const WD = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

export function Calendar({ jd, monthLabel, daysInMonth, firstCol, byDay }: {
  jd: number; monthLabel: string; daysInMonth: number; firstCol: number; byDay: Map<number, AgendaItem[]>;
}) {
  const cells: React.ReactNode[] = [];
  for (let i = 0; i < firstCol; i++) cells.push(<div key={`e${i}`} className="cal-day empty" />);
  for (let d = 1; d <= daysInMonth; d++) {
    const evs = byDay.get(d) ?? [];
    cells.push(
      <div key={d} className={`cal-day${d === jd ? " today" : ""}`}>
        <span>{digitsEnToFa(String(d))}</span>
        <div className="cal-dots">
          {evs.slice(0, 4).map((e) => (
            <span key={e.id} className="cal-dot" style={{ background: KINDS[e.kind]?.color ?? "#888" }} title={e.title} />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="cal">
      <div className="cal-head"><strong>{monthLabel}</strong></div>
      <div className="cal-grid">
        {WD.map((w) => <div key={w} className="cal-wd">{w}</div>)}
        {cells}
      </div>
      <div className="legend">
        {Object.entries(KINDS).map(([k, v]) => <span key={k}><i style={{ background: v.color }} />{v.label}</span>)}
      </div>
    </div>
  );
}
