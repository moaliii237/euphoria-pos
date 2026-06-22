// Persian and Arabic-Indic digit handling.
// Rule: the user may TYPE Persian/Arabic digits, but all math and storage use ASCII.
// Always run digitsFaToEn() on numeric input before parsing.

const FA = "۰۱۲۳۴۵۶۷۸۹"; // ۰..۹
const AR = "٠١٢٣٤٥٦٧٨٩"; // ٠..٩
const EN = "0123456789";

/** Convert Persian and Arabic digits in a string to ASCII 0-9. */
export function digitsFaToEn(input: string): string {
  let out = "";
  for (const ch of input) {
    const fa = FA.indexOf(ch);
    if (fa > -1) { out += EN[fa]; continue; }
    const ar = AR.indexOf(ch);
    if (ar > -1) { out += EN[ar]; continue; }
    out += ch;
  }
  return out;
}

/** Convert ASCII digits in a string to Persian digits (display only). */
export function digitsEnToFa(input: string): string {
  let out = "";
  for (const ch of input) {
    const en = EN.indexOf(ch);
    out += en > -1 ? FA[en] : ch;
  }
  return out;
}

/** Parse a number from user input that may contain Persian digits, separators, or spaces. */
export function parseNumber(input: string): number {
  const cleaned = digitsFaToEn(input).replace(/[,٬\s]/g, "").trim();
  if (cleaned === "") return NaN;
  return Number(cleaned);
}
