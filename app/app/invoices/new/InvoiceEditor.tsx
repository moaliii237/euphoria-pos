"use client";

import { useMemo, useState } from "react";
import type { SaleItem } from "@/lib/queries";
import { sqmToBoxes, computeLine } from "@/lib/tile";
import { formatToman } from "@/lib/money";
import { parseNumber } from "@/lib/digits";
import { saveInvoice, type DraftLine } from "./actions";

interface CustomerOpt { id: number; label: string; isB2B: boolean }
interface SupplierOpt { id: number; name: string }

interface Row {
  key: number;
  item: SaleItem;
  lotId: number | null;
  sqmToCover: number;
  wastePct: number;   // fraction
  discountPct: number;
}

let counter = 1;

export function InvoiceEditor({ items, customers, suppliers }: { items: SaleItem[]; customers: CustomerOpt[]; suppliers: SupplierOpt[] }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [pickSku, setPickSku] = useState<number | "">("");
  const [customerId, setCustomerId] = useState<number | "">("");
  const [method, setMethod] = useState("cash");
  const [delSupplierId, setDelSupplierId] = useState<number | "">("");
  const [delNo, setDelNo] = useState("");
  const [driver, setDriver] = useState("");
  const [carrier, setCarrier] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [plate, setPlate] = useState("");
  const [newMode, setNewMode] = useState(false);
  const [ncFirst, setNcFirst] = useState(""); const [ncLast, setNcLast] = useState("");
  const [ncPhone, setNcPhone] = useState(""); const [ncAddr, setNcAddr] = useState(""); const [ncBirth, setNcBirth] = useState("");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<null | { ok: boolean; id?: number; invoiceNo?: string; taxid?: string | null; message?: string }>(null);

  function addRow() {
    if (pickSku === "") return;
    const item = items.find((i) => i.skuId === pickSku);
    if (!item) return;
    const bestLot = [...item.lots].sort((a, b) => b.onHand - a.onHand)[0] ?? null;
    setRows((r) => [...r, { key: counter++, item, lotId: bestLot?.id ?? null, sqmToCover: 0, wastePct: 0.1, discountPct: 0 }]);
    setPickSku("");
  }

  const update = (key: number, patch: Partial<Row>) =>
    setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const remove = (key: number) => setRows((r) => r.filter((x) => x.key !== key));

  // compute per-row + totals
  const computed = rows.map((row) => {
    const boxSqm = row.item.boxSqm ?? 1;
    const isTile = row.item.boxSqm != null;
    const rounding = isTile ? sqmToBoxes(row.sqmToCover, row.wastePct, boxSqm) : { boxes: Math.ceil(row.sqmToCover), sqmOrdered: row.sqmToCover, sqmWaste: 0 };
    const qty = isTile ? rounding.sqmOrdered : row.sqmToCover;
    const totals = computeLine({ qty, unitPriceRial: row.item.unitPriceRial, discountPct: row.discountPct, vatRate: row.item.vatRate });
    const lot = row.item.lots.find((l) => l.id === row.lotId) ?? null;
    const shortLot = lot ? lot.onHand < rounding.boxes : false;
    return { row, rounding, qty, totals, lot, shortLot, isTile };
  });

  const sum = computed.reduce(
    (a, c) => ({ gross: a.gross + c.totals.gross, discount: a.discount + c.totals.discount, vat: a.vat + c.totals.vat, total: a.total + c.totals.total }),
    { gross: 0, discount: 0, vat: 0, total: 0 }
  );

  async function onSave() {
    setSaving(true);
    setResult(null);
    const lines: DraftLine[] = computed.map((c) => ({
      skuId: c.row.item.skuId,
      lotId: c.row.lotId,
      qty: c.qty,
      sqmToCover: c.isTile ? c.row.sqmToCover : null,
      wastePct: c.isTile ? c.row.wastePct : null,
      boxes: c.isTile ? c.rounding.boxes : null,
      discountPct: c.row.discountPct,
    }));
    const res = await saveInvoice({
      customerId: customerId === "" ? null : customerId, paymentMethod: method, lines,
      delivery: { supplierId: delSupplierId === "" ? null : delSupplierId, supplierDeliveryNo: delNo, driverName: driver, carrierCompany: carrier, driverPhone, vehiclePlate: plate },
      newCustomer: newMode && ncPhone.trim() ? { firstName: ncFirst, lastName: ncLast, phone: ncPhone, address: ncAddr, birthJalali: ncBirth } : undefined,
    });
    setResult(res);
    setSaving(false);
    if (res.ok) setRows([]);
  }

  if (result?.ok) {
    return (
      <div className="card" style={{ maxWidth: 540 }}>
        <h2 style={{ marginTop: 0 }}>فاکتور ثبت شد</h2>
        <p>شماره فاکتور: <strong className="num">{result.invoiceNo}</strong></p>
        <p>شناسه مالیاتی: <span className="num">{result.taxid}</span></p>
        <p className="banner gold">{result.message}</p>
        <div className="actions">
          <a className="btn btn-gold" href={`/invoices/${result.id}`}>مشاهده و چاپ رسید</a>
          <a className="btn" href={`/invoices/${result.id}/delivery`}>چاپ حواله راننده</a>
          <button className="btn" onClick={() => setResult(null)}>فاکتور جدید</button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid" style={{ gridTemplateColumns: "1fr 320px", alignItems: "start" }}>
      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        {/* add bar */}
        <div className="row" style={{ padding: 14, borderBottom: "1px solid var(--border)" }}>
          <select className="select" value={pickSku} onChange={(e) => setPickSku(e.target.value ? Number(e.target.value) : "")}>
            <option value="">+ افزودن کالا...</option>
            {items.map((i) => (
              <option key={i.skuId} value={i.skuId}>{i.productName} ({i.brandName}) - {i.totalBoxes}ک</option>
            ))}
          </select>
          <button className="btn btn-primary" onClick={addRow} disabled={pickSku === ""}>افزودن</button>
        </div>

        {rows.length === 0 ? (
          <p className="muted" style={{ padding: 22 }}>هنوز کالایی اضافه نشده.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>کالا</th><th>سری تولید</th><th>متراژ / تعداد</th><th>پرتی</th>
                <th>کارتن</th><th>تخفیف</th><th>جمع ردیف</th><th></th>
              </tr>
            </thead>
            <tbody>
              {computed.map((c) => (
                <tr key={c.row.key}>
                  <td>
                    {c.row.item.productName}
                    <div><span className={`chip${c.row.item.brandIsOwn ? " own" : ""}`}>{c.row.item.brandName}</span></div>
                    {c.shortLot && (
                      <div className="banner warn" style={{ marginTop: 6 }}>
                        موجودی این سری کافی نیست. سری دیگری انتخاب کنید (سایه/کالیبر ممکن است فرق داشته باشد).
                      </div>
                    )}
                  </td>
                  <td>
                    {c.row.item.lots.length === 0 ? <span className="muted">-</span> : (
                      <select className="select" value={c.row.lotId ?? ""} onChange={(e) => update(c.row.key, { lotId: Number(e.target.value) })}>
                        {c.row.item.lots.map((l) => (
                          <option key={l.id} value={l.id}>{l.lotCode} (ک{l.caliber ?? "-"}) · {l.onHand}ک</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td style={{ width: 92 }}>
                    {c.isTile ? (
                      <input className="input num" type="text" inputMode="decimal" defaultValue="0"
                        onChange={(e) => update(c.row.key, { sqmToCover: parseNumber(e.target.value) || 0 })} />
                    ) : (
                      <input className="input num" type="text" inputMode="decimal" defaultValue="0"
                        onChange={(e) => update(c.row.key, { sqmToCover: parseNumber(e.target.value) || 0 })} />
                    )}
                  </td>
                  <td style={{ width: 70 }}>
                    {c.isTile ? (
                      <select className="select" value={c.row.wastePct} onChange={(e) => update(c.row.key, { wastePct: Number(e.target.value) })}>
                        <option value={0.08}>۸٪</option><option value={0.1}>۱۰٪</option><option value={0.12}>۱۲٪</option>
                      </select>
                    ) : <span className="muted">-</span>}
                  </td>
                  <td className="num">{c.isTile ? `${c.rounding.boxes} (${c.rounding.sqmOrdered}m²)` : c.qty}</td>
                  <td style={{ width: 64 }}>
                    <input className="input num" type="text" inputMode="decimal" defaultValue="0"
                      onChange={(e) => update(c.row.key, { discountPct: parseNumber(e.target.value) || 0 })} />
                  </td>
                  <td className="num">{formatToman(c.totals.net)}</td>
                  <td><button className="btn btn-danger" onClick={() => remove(c.row.key)}>حذف</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* summary panel */}
      <div className="card" style={{ position: "sticky", top: 20 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <label className="muted" style={{ fontSize: 13 }}>مشتری</label>
          <button type="button" className="btn" style={{ padding: "3px 10px", fontSize: 12 }} onClick={() => setNewMode(!newMode)}>
            {newMode ? "انتخاب از لیست" : "+ مشتری جدید"}
          </button>
        </div>
        {!newMode ? (
          <select className="select" style={{ marginTop: 6 }} value={customerId} onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">مشتری گذری (نقدی)</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.label}{c.isB2B ? " (حقوقی)" : ""}</option>)}
          </select>
        ) : (
          <div className="grid" style={{ gap: 8, marginTop: 6 }}>
            <div className="row" style={{ gap: 8 }}>
              <input className="input" placeholder="نام" value={ncFirst} onChange={(e) => setNcFirst(e.target.value)} />
              <input className="input" placeholder="نام خانوادگی" value={ncLast} onChange={(e) => setNcLast(e.target.value)} />
            </div>
            <input className="input num" placeholder="تلفن *" value={ncPhone} onChange={(e) => setNcPhone(e.target.value)} />
            <input className="input" placeholder="آدرس" value={ncAddr} onChange={(e) => setNcAddr(e.target.value)} />
            <input className="input num" placeholder="تاریخ تولد (1370/03/15)" value={ncBirth} onChange={(e) => setNcBirth(e.target.value)} />
          </div>
        )}

        <label className="muted" style={{ fontSize: 13, display: "block", marginTop: 14 }}>روش پرداخت</label>
        <select className="select" style={{ marginTop: 6 }} value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="cash">نقد</option><option value="card">کارت</option>
          <option value="transfer">کارت‌به‌کارت / انتقال</option><option value="credit">نسیه</option>
        </select>

        <div className="form-section" style={{ marginTop: 16, fontSize: 12.5 }}>حواله انبار و حمل‌ونقل</div>
        <select className="select" style={{ marginTop: 8 }} value={delSupplierId} onChange={(e) => setDelSupplierId(e.target.value ? Number(e.target.value) : "")}>
          <option value="">انبار / تأمین‌کننده...</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <input className="input" style={{ marginTop: 8 }} placeholder="شماره حواله تأمین‌کننده (اختیاری)" value={delNo} onChange={(e) => setDelNo(e.target.value)} />
        <input className="input" style={{ marginTop: 8 }} placeholder="شرکت حمل‌ونقل" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
        <input className="input" style={{ marginTop: 8 }} placeholder="نام راننده" value={driver} onChange={(e) => setDriver(e.target.value)} />
        <div className="row" style={{ gap: 8, marginTop: 8 }}>
          <input className="input num" placeholder="تلفن راننده" value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} />
          <input className="input num" placeholder="پلاک خودرو" value={plate} onChange={(e) => setPlate(e.target.value)} />
        </div>

        <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "16px 0" }} />
        <Line label="جمع کل" value={formatToman(sum.gross)} />
        <Line label="تخفیف" value={formatToman(sum.discount)} />
        <Line label="مالیات (۱۰٪)" value={formatToman(sum.vat)} />
        <div className="row" style={{ fontWeight: 800, color: "var(--accent)", marginTop: 8, fontSize: 17 }}>
          <span>قابل پرداخت</span><span className="num right">{formatToman(sum.total)}</span>
        </div>

        <button className="btn btn-gold" style={{ width: "100%", marginTop: 16, padding: 13, justifyContent: "center" }}
          onClick={onSave} disabled={saving || rows.length === 0}>
          {saving ? "در حال ثبت..." : "ثبت فاکتور و ارسال به مودیان"}
        </button>
        {result && !result.ok && <p className="banner warn" style={{ marginTop: 10 }}>{result.message}</p>}
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="row" style={{ padding: "4px 0" }}>
      <span className="muted">{label}</span><span className="num right">{value}</span>
    </div>
  );
}
