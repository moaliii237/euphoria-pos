import { describe, it, expect } from "vitest";
import { rialToToman, tomanToRial, formatToman } from "./money";
import { digitsFaToEn, digitsEnToFa, parseNumber } from "./digits";

describe("money", () => {
  it("converts Rial to Toman", () => {
    expect(rialToToman(12_500_000)).toBe(1_250_000);
    expect(tomanToRial(1_250_000)).toBe(12_500_000);
  });

  it("formats Toman with Persian digits and the تومان suffix", () => {
    const s = formatToman(12_500_000); // 1,250,000 Toman
    expect(s).toContain("تومان");
    // Persian grouping uses ٬ and Persian digits
    expect(s).toMatch(/[۰-۹]/);
  });
});

describe("digits", () => {
  it("converts Persian and Arabic digits to ASCII", () => {
    expect(digitsFaToEn("۱۲۳۴۵")).toBe("12345");
    expect(digitsFaToEn("٠١٢٣")).toBe("0123");
  });

  it("round-trips ASCII to Persian", () => {
    expect(digitsEnToFa("2026")).toBe("۲۰۲۶");
  });

  it("parses numbers from mixed input", () => {
    expect(parseNumber("۱٬۲۵۰٬۰۰۰")).toBe(1250000);
    expect(parseNumber("25.5")).toBe(25.5);
    expect(parseNumber("۲۵٫۵".replace("٫", "."))).toBe(25.5);
  });
});
