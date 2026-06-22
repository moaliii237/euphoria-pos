// Date rules: store UTC (ISO) everywhere, RENDER Jalali (Shamsi) only.
// Never store a Jalali string in the database.

import { format, newDate } from "date-fns-jalali";
import { digitsFaToEn } from "./digits";

/** Convert a Jalali y/m/d (month 1-based) to a Gregorian Date at local midnight. */
export function jalaliToDate(jy: number, jm: number, jd: number): Date {
  return newDate(jy, jm - 1, jd);
}

export interface JDate { jy: number; jm: number; jd: number }

/** Parse a Jalali date typed as "1370/03/15" (Persian digits ok). Returns null if invalid. */
export function parseJalali(input: string): JDate | null {
  const parts = digitsFaToEn(input).split(/[^0-9]+/).filter(Boolean).map(Number);
  if (parts.length < 3) return null;
  const [jy, jm, jd] = parts;
  if (!(jy > 1200 && jy < 1500) || !(jm >= 1 && jm <= 12) || !(jd >= 1 && jd <= 31)) return null;
  return { jy, jm, jd };
}

/** Today's Jalali year/month/day. */
export function jalaliTodayParts(): JDate {
  const now = new Date();
  return { jy: Number(format(now, "yyyy")), jm: Number(format(now, "M")), jd: Number(format(now, "d")) };
}

/** Render Jalali parts as "1370/03/15", or "-" if incomplete. */
export function formatJalaliParts(j: { jy: number | null; jm: number | null; jd: number | null }): string {
  if (!j.jy || !j.jm || !j.jd) return "-";
  return `${j.jy}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`;
}

/** Render a Date (or ISO string) as Jalali yyyy/MM/dd, e.g. "1405/03/28". */
export function formatJalali(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return format(date, "yyyy/MM/dd");
}

/** Render a Date as Jalali date + time, e.g. "1405/03/28 14:05". */
export function formatJalaliDateTime(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return format(date, "yyyy/MM/dd HH:mm");
}

/** Long Persian form, e.g. "۲۸ خرداد ۱۴۰۵". */
export function formatJalaliLong(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return format(date, "d MMMM yyyy");
}
