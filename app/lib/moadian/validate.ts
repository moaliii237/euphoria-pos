// Pre-flight checks that catch the most common Moadian hard-rejections BEFORE we transmit.
// Errors 0333 (شناسه mismatch), 0344 (VAT-rate mismatch), 0303301 (invalid code) reject the
// WHOLE invoice, so every line must carry a valid 13-digit national code and a unit code.

import type { MoadianInvoice } from "./types";

export function validateInvoice(inv: MoadianInvoice): string[] {
  const problems: string[] = [];

  if (!inv.clientRef) problems.push("missing clientRef (idempotency key)");
  if (inv.inty !== 1 && inv.inty !== 2) problems.push("inty must be 1 (B2B) or 2 (B2C)");
  if (!inv.sellerEconomicCode) problems.push("missing sellerEconomicCode");

  if (inv.inty === 1) {
    // B2B requires buyer identity, or the invoice is rejected.
    const b = inv.buyer;
    if (!b || (!b.economicCode && !b.nationalId)) {
      problems.push("type-1 (B2B) invoice needs buyer economicCode or nationalId");
    }
  }

  if (!inv.lines || inv.lines.length === 0) problems.push("invoice has no lines");

  inv.lines?.forEach((l, i) => {
    if (!/^\d{13}$/.test(l.sstid)) {
      problems.push(`line ${i + 1}: sstid (شناسه کالا) must be 13 digits, got "${l.sstid}"`);
    }
    if (!l.mu) problems.push(`line ${i + 1}: missing unit code (mu)`);
    if (!(l.am > 0)) problems.push(`line ${i + 1}: quantity (am) must be > 0`);
    if (!(l.fee >= 0)) problems.push(`line ${i + 1}: unit price (fee) must be >= 0`);
    // The money fields must reconcile, or Moadian rejects on a sum mismatch.
    if (l.adis !== l.prdis - l.dis) problems.push(`line ${i + 1}: adis must equal prdis - dis`);
    if (l.tsstam !== l.adis + l.vam) problems.push(`line ${i + 1}: tsstam must equal adis + vam`);
  });

  return problems;
}
