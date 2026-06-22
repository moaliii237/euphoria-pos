// Tile-specific math. Tile is sold by square meter but ships in whole boxes.
// You cannot sell a partial box, so an order rounds UP to the next whole box.

export interface BoxRounding {
  /** whole boxes the customer must buy */
  boxes: number;
  /** actual square meters that many boxes cover (boxes * boxSqm) */
  sqmOrdered: number;
  /** square meters of waste/offcut the customer pays for (sqmOrdered - sqmToCover) */
  sqmWaste: number;
}

/**
 * Given the area to cover, a cutting-waste percentage, and the sqm per box,
 * compute the whole-box order. wastePct is a fraction (0.10 = 10%).
 */
export function sqmToBoxes(sqmToCover: number, wastePct: number, boxSqm: number): BoxRounding {
  if (boxSqm <= 0) throw new Error("boxSqm must be > 0");
  if (sqmToCover < 0 || wastePct < 0) throw new Error("inputs must be >= 0");
  const target = sqmToCover * (1 + wastePct);
  const boxes = Math.ceil(target / boxSqm);
  const sqmOrdered = round4(boxes * boxSqm);
  return { boxes, sqmOrdered, sqmWaste: round4(sqmOrdered - sqmToCover) };
}

export interface LineTotals {
  /** gross before discount, in Rial */
  gross: number;
  /** discount applied, in Rial */
  discount: number;
  /** net = gross - discount, in Rial */
  net: number;
  /** VAT on net, in Rial */
  vat: number;
  /** payable = net + vat, in Rial */
  total: number;
}

/**
 * Compute one invoice line in Rial integers.
 * qty is in the line's unit (e.g. sqm), unitPriceRial is per that unit.
 * discount is taken as a percentage if discountPct > 0, else the absolute discountRial.
 */
export function computeLine(args: {
  qty: number;
  unitPriceRial: number;
  discountPct?: number;
  discountRial?: number;
  vatRate?: number; // fraction, default 0.10
}): LineTotals {
  const { qty, unitPriceRial, discountPct = 0, discountRial = 0, vatRate = 0.1 } = args;
  const gross = Math.round(qty * unitPriceRial);
  const discount = discountPct > 0 ? Math.round(gross * (discountPct / 100)) : Math.round(discountRial);
  const net = gross - discount;
  const vat = Math.round(net * vatRate);
  return { gross, discount, net, vat, total: net + vat };
}

function round4(n: number): number {
  return Math.round(n * 1e4) / 1e4;
}
