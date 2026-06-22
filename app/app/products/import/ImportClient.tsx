"use client";

import { useState } from "react";
import { digitsFaToEn } from "@/lib/digits";
import { importProducts, type ImportRow, type ImportResult } from "./actions";

// Accepted headers (case-insensitive). Both English and a couple Persian aliases.
const MAP: Record<string, keyof ImportRow> = {
  name: "name", "نام": "name", brand: "brand", "برند": "brand",
  format: "format", "سایز": "format", box_sqm: "boxSqm", boxsqm: "boxSqm", "متراژ": "boxSqm",
  pieces_per_box: "piecesPerBox", "تعداد": "piecesPerBox", unit: "unit", "واحد": "unit",
  price_toman: "priceToman", price: "priceToman", "قیمت": "priceToman",
  lot: "lot", "سری": "lot", boxes: "boxes", qty: "boxes", "موجودی": "boxes", "تعداد_کارتن": "boxes",
  shenase_kala: "shenaseKala", "شناسه_کالا": "shenaseKala",
};
const NUMERIC = new Set<keyof ImportRow>(["boxSqm", "piecesPerBox", "priceToman", "boxes"]);

const SAMPLE = `name,brand,format,box_sqm,pieces_per_box,unit,price_toman,lot,boxes,shenase_kala
کرم ماربل ۶۰x۶۰,Euphoria,60x60,1.44,4,sqm,145000,L25-01,80,2680111110010
استون گری ۸۰x۸۰,Euphoria,80x80,1.28,2,sqm,210000,L25-02,40,2680111110011
وایت زلیج ۷.۵x۳۰,Marca Corona,7.5x30,0.5,22,sqm,320000,MC-07,25,2680111110012`;

function parseCsv(text: string): { rows: ImportRow[]; headers: string[] } {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return { rows: [], headers: [] };
  const split = (l: string) => l.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
  const headers = split(lines[0]).map((h) => h.toLowerCase());
  const rows: ImportRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = split(lines[i]);
    const row: Partial<ImportRow> = {};
    headers.forEach((h, idx) => {
      const key = MAP[h];
      if (!key) return;
      const raw = digitsFaToEn(cells[idx] ?? "").trim();
      if (raw === "") return;
      if (NUMERIC.has(key)) (row as Record<string, unknown>)[key] = Number(raw.replace(/,/g, ""));
      else (row as Record<string, unknown>)[key] = raw;
    });
    if (row.name) rows.push(row as ImportRow);
  }
  return { rows, headers };
}

export function ImportClient() {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => { const t = String(reader.result || ""); setText(t); setRows(parseCsv(t).rows); setResult(null); };
    reader.readAsText(f, "utf-8");
  }
  function onParse() { setRows(parseCsv(text).rows); setResult(null); }
  async function onImport() {
    setBusy(true);
    const r = await importProducts(rows);
    setResult(r);
    setBusy(false);
  }

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card">
        <div className="form-section">ورود اطلاعات</div>
        <p className="hint" style={{ margin: "8px 0 12px" }}>
          فایل CSV را بارگذاری کنید یا متن را بچسبانید. ستون‌ها: <code className="k">name, brand, format, box_sqm, pieces_per_box, unit, price_toman, lot, boxes, shenase_kala</code>.
          فقط <code className="k">name</code> و <code className="k">boxes</code> (موجودی) ضروری‌اند.
        </p>
        <div className="toolbar">
          <input type="file" accept=".csv,text/csv" onChange={onFile} className="input" style={{ maxWidth: 280 }} />
          <button className="btn" onClick={() => { setText(SAMPLE); setRows(parseCsv(SAMPLE).rows); setResult(null); }}>نمونه</button>
        </div>
        <textarea className="input" style={{ minHeight: 130, fontFamily: "monospace", direction: "ltr" }}
          value={text} onChange={(e) => setText(e.target.value)} placeholder="name,brand,boxes&#10;..." />
        <div className="actions">
          <button className="btn btn-primary" onClick={onParse} disabled={!text.trim()}>بررسی</button>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "14px 18px" }} className="row">
            <span className="section-title">پیش‌نمایش ({rows.length} ردیف)</span>
            <button className="btn btn-gold right" onClick={onImport} disabled={busy}>
              {busy ? "در حال افزودن..." : "افزودن به موجودی"}
            </button>
          </div>
          <table className="table">
            <thead><tr><th>نام</th><th>برند</th><th>سایز</th><th>هر کارتن</th><th>واحد</th><th>قیمت</th><th>سری</th><th>موجودی</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.name}</td><td>{r.brand || "Euphoria"}</td><td className="num">{r.format ?? "-"}</td>
                  <td className="num">{r.boxSqm ?? "-"}</td><td>{r.unit ?? "sqm"}</td>
                  <td className="num">{r.priceToman ? r.priceToman.toLocaleString("fa-IR") : "-"}</td>
                  <td className="num">{r.lot ?? "-"}</td><td className="num">{r.boxes ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {result && (
        <div className={`banner ${result.ok ? "gold" : "warn"}`}>
          <strong>{result.ok ? "انجام شد" : "با هشدار انجام شد"}</strong>: {result.created} کالای جدید،
          {" "}{result.matched} کالای موجود به‌روزشده، {result.stockAdded} کارتن به موجودی اضافه شد.
          {result.errors.length > 0 && <div style={{ marginTop: 8 }}>{result.errors.map((e, i) => <div key={i}>- {e}</div>)}</div>}
        </div>
      )}
    </div>
  );
}
