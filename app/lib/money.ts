// Money rules for Iran. THE invariant: store RIAL as an integer, display TOMAN.
// 1 Toman = 10 Rial. Never store floats. Never store Toman.
// Tile-shop invoice totals stay well within Number.MAX_SAFE_INTEGER (~9e15 Rial),
// but treat every amount as an integer number of Rial.

import { digitsEnToFa } from "./digits";

const faGroup = new Intl.NumberFormat("fa-IR", { useGrouping: true, maximumFractionDigits: 0 });
const enGroup = new Intl.NumberFormat("en-US", { useGrouping: true, maximumFractionDigits: 0 });

/** Rial integer -> Toman integer (truncates the last digit; Rial is always a multiple of 10 in practice). */
export function rialToToman(rial: number): number {
  return Math.trunc(rial / 10);
}

/** Toman integer -> Rial integer. */
export function tomanToRial(toman: number): number {
  return Math.round(toman * 10);
}

/** Format a Rial amount as Toman with Persian digits and grouping, e.g. "۱٬۲۵۰٬۰۰۰ تومان". */
export function formatToman(rial: number, opts: { suffix?: boolean; persian?: boolean } = {}): string {
  const { suffix = true, persian = true } = opts;
  const toman = rialToToman(rial);
  // Intl fa-IR already yields Persian digits; en-US yields Latin.
  const body = persian ? faGroup.format(toman) : enGroup.format(toman);
  return suffix ? `${body} تومان` : body;
}

/** Format a raw Rial amount (e.g. on a legal fiscal document that must show Rial). */
export function formatRial(rial: number, opts: { suffix?: boolean; persian?: boolean } = {}): string {
  const { suffix = true, persian = true } = opts;
  const grouped = persian ? faGroup.format(rial) : enGroup.format(rial);
  return suffix ? `${grouped} ریال` : grouped; // ریال
}

/** Group an integer with thousands separators in Persian digits (no currency word). */
export function groupFa(n: number): string {
  return digitsEnToFa(enGroup.format(Math.trunc(n)));
}
