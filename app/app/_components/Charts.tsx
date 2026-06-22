// Lightweight CSS bar charts (server components, no client lib). Themed navy + gold.

export interface Bar { label: string; value: number; display?: string; highlight?: boolean }

/** Vertical bars, good for monthly trends. */
export function VBars({ data, gold = false }: { data: Bar[]; gold?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="vbars">
      {data.map((d, i) => (
        <div className="vbar-col" key={i}>
          <div className="vbar-val num">{d.display ?? d.value}</div>
          <div className="vbar-track">
            <div className={`vbar-fill${gold || d.highlight ? " hl" : ""}`} style={{ height: `${Math.max(2, Math.round((d.value / max) * 100))}%` }} />
          </div>
          <div className="vbar-label">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

/** Horizontal bars, good for ranking (brands, customers). */
export function HBars({ data }: { data: Bar[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="hbars">
      {data.map((d, i) => (
        <div className="hbar-row" key={i}>
          <div className="hbar-label">{d.label}</div>
          <div className="hbar-track"><div className="hbar-fill" style={{ width: `${Math.max(2, Math.round((d.value / max) * 100))}%` }} /></div>
          <div className="hbar-val num">{d.display ?? d.value}</div>
        </div>
      ))}
    </div>
  );
}
