import { describe, it, expect } from "vitest";
import { sqmToBoxes, computeLine } from "./tile";

describe("sqmToBoxes", () => {
  it("rounds up to whole boxes with waste", () => {
    // need 25 sqm, +10% waste = 27.5, box = 1.44 -> ceil(27.5/1.44)=20 boxes -> 28.8 sqm
    const r = sqmToBoxes(25, 0.1, 1.44);
    expect(r.boxes).toBe(20);
    expect(r.sqmOrdered).toBeCloseTo(28.8, 4);
    expect(r.sqmWaste).toBeCloseTo(3.8, 4);
  });

  it("never sells a partial box", () => {
    // need exactly 1.44 with 0 waste -> exactly 1 box
    expect(sqmToBoxes(1.44, 0, 1.44).boxes).toBe(1);
    // need a hair over one box -> 2 boxes
    expect(sqmToBoxes(1.45, 0, 1.44).boxes).toBe(2);
  });

  it("handles zero area", () => {
    expect(sqmToBoxes(0, 0.1, 1.2).boxes).toBe(0);
  });

  it("throws on non-positive box size", () => {
    expect(() => sqmToBoxes(10, 0.1, 0)).toThrow();
  });
});

describe("computeLine", () => {
  it("computes gross, percent discount, vat, total in Rial", () => {
    // 28.8 sqm at 1,200,000 Rial/sqm = 34,560,000 ; 5% discount ; 10% vat
    const t = computeLine({ qty: 28.8, unitPriceRial: 1_200_000, discountPct: 5, vatRate: 0.1 });
    expect(t.gross).toBe(34_560_000);
    expect(t.discount).toBe(1_728_000);
    expect(t.net).toBe(32_832_000);
    expect(t.vat).toBe(3_283_200);
    expect(t.total).toBe(36_115_200);
  });

  it("supports absolute discount", () => {
    const t = computeLine({ qty: 10, unitPriceRial: 1_000_000, discountRial: 500_000, vatRate: 0.1 });
    expect(t.gross).toBe(10_000_000);
    expect(t.discount).toBe(500_000);
    expect(t.net).toBe(9_500_000);
    expect(t.total).toBe(10_450_000);
  });
});
