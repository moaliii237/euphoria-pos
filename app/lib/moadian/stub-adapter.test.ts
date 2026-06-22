import { describe, it, expect } from "vitest";
import { StubAdapter } from "./stub-adapter";
import type { MoadianInvoice } from "./types";

const goodInvoice: MoadianInvoice = {
  clientRef: "INV-1001",
  inty: 2, // B2C walk-in, no buyer needed
  inp: 1,
  ins: 1,
  indatim: 1_700_000_000_000,
  sellerEconomicCode: "411111111111",
  lines: [
    // one box-rounded tile line: 34,560,000 Rial gross, no discount, 10% VAT
    { sstid: "2680111110001", description: "Mocha 60x60", am: 28.8, mu: "1645", fee: 1_200_000,
      prdis: 34_560_000, dis: 0, adis: 34_560_000, vra: 10, vam: 3_456_000, tsstam: 38_016_000 },
  ],
};

describe("StubAdapter", () => {
  it("accepts a valid B2C invoice and returns a 22-char tax id", async () => {
    const r = await new StubAdapter().submitInvoice(goodInvoice);
    expect(r.status).toBe("accepted");
    expect(r.taxid).toHaveLength(22);
  });

  it("rejects a line with a bad national code", async () => {
    const bad = { ...goodInvoice, lines: [{ ...goodInvoice.lines[0], sstid: "123" }] };
    const r = await new StubAdapter().submitInvoice(bad);
    expect(r.status).toBe("rejected");
    expect(r.message).toContain("13 digits");
  });

  it("rejects a B2B invoice with no buyer identity", async () => {
    const bad: MoadianInvoice = { ...goodInvoice, inty: 1, buyer: undefined };
    const r = await new StubAdapter().submitInvoice(bad);
    expect(r.status).toBe("rejected");
    expect(r.message).toContain("buyer");
  });
});
