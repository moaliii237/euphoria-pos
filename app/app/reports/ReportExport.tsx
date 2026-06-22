"use client";

// Build a UTF-8 CSV (with BOM so Excel shows Persian correctly) from the report data and download
// it. Pure client-side, no server round-trip, works fully offline. Toman values are written as
// plain integers so the accountant can pivot them in Excel.
interface Monthly { label: string; sales: number; amount: number; profit: number; activeCustomers: number }
interface Brand { brand: string; amount: number; profit: number; qty: number }
interface TopCustomer { rank: number; name: string; orders: number; amount: number }

const toToman = (rial: number) => Math.trunc(rial / 10);
const esc = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function ReportExport({ period, monthly, brands, topCustomers }: {
  period: string; monthly: Monthly[]; brands: Brand[]; topCustomers: TopCustomer[];
}) {
  function download() {
    const rows: (string | number)[][] = [];
    rows.push([`گزارش فروش - ${period}`]);
    rows.push([]);
    rows.push(["ماه", "تعداد فاکتور", "مبلغ فروش (تومان)", "سود (تومان)", "مشتریان فعال"]);
    monthly.forEach((m) => rows.push([m.label, m.sales, toToman(m.amount), toToman(m.profit), m.activeCustomers]));
    rows.push([]);
    rows.push(["برند", "فروش (تومان)", "سود (تومان)", "متراژ"]);
    brands.forEach((b) => rows.push([b.brand, toToman(b.amount), toToman(b.profit), Math.round(b.qty)]));
    rows.push([]);
    rows.push(["رتبه", "مشتری", "تعداد خرید", "مبلغ کل (تومان)"]);
    topCustomers.forEach((c) => rows.push([c.rank, c.name, c.orders, toToman(c.amount)]));

    const csv = "﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `euphoria-report-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return <button type="button" className="btn" onClick={download}>خروجی Excel</button>;
}
