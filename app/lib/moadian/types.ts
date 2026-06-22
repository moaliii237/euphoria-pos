// The shape of an invoice as Moadian (سامانه مودیان) needs it, simplified to what the
// relay providers (Malitor / Limotx) accept. Field names mirror the Moadian spec so the
// mapping is obvious. See BUILD-SPEC.md section 1 and the field checklist.

export interface MoadianLine {
  /** شناسه کالا و خدمت: 13-digit national item/service code. REQUIRED or the invoice is rejected. */
  sstid: string;
  /** sstt: description shown on the invoice */
  description: string;
  /** quantity in the unit below */
  am: number;
  /** واحد اندازه گیری: Moadian unit code (sqm = "1645") */
  mu: string;
  /** unit price in RIAL (integer) */
  fee: number;
  /** prdis: مبلغ قبل از تخفیف, gross before discount (am * fee), RIAL */
  prdis: number;
  /** dis: مبلغ تخفیف, discount, RIAL */
  dis: number;
  /** adis: مبلغ بعد از تخفیف, net after discount (prdis - dis), RIAL */
  adis: number;
  /** vra: نرخ مالیات بر ارزش افزوده, VAT rate as a percentage integer (10 = 10%) */
  vra: number;
  /** vam: مبلغ مالیات بر ارزش افزوده, VAT amount on adis, RIAL */
  vam: number;
  /** tsstam: مبلغ کل قلم, line payable (adis + vam), RIAL */
  tsstam: number;
}

export interface MoadianInvoice {
  /** internal idempotency key so a retry never double-submits */
  clientRef: string;
  /** invoice type: 1 = B2B, 2 = B2C final consumer */
  inty: 1 | 2;
  /** pattern: 1 = فروش (sale) */
  inp: number;
  /** subject: 1 = اصلی (original) */
  ins: number;
  /** issue date as a unix epoch millisecond number (Moadian wants epoch; we store UTC) */
  indatim: number;
  /** seller economic code */
  sellerEconomicCode: string;
  /** buyer identity (null/empty for a B2C walk-in) */
  buyer?: {
    economicCode?: string;
    nationalId?: string;
    postalCode?: string;
  };
  lines: MoadianLine[];
  /** invoice-level sums (RIAL). Moadian reconciles these against the line totals. */
  tprdis?: number; // sum of line prdis (gross)
  tdis?: number;   // sum of line discount
  tadis?: number;  // sum of line net after discount
  tvam?: number;   // sum of line VAT
  tbill?: number;  // grand total payable (tadis + tvam)
}

export interface MoadianResult {
  /** the 22-char unique tax id (شماره منحصر به فرد مالیاتی), present once accepted */
  taxid: string | null;
  /** the provider/Moadian reference for this submission */
  referenceNumber: string | null;
  /** lifecycle status */
  status: "accepted" | "queued" | "rejected" | "failed";
  /** Moadian error code on rejection (e.g. 0333, 0344, 0303301) */
  rejectCode?: string;
  /** human-readable message */
  message?: string;
}

/** The one interface the whole app codes against. Swap adapters by config, never by rewrite. */
export interface MoadianAdapter {
  submitInvoice(invoice: MoadianInvoice): Promise<MoadianResult>;
}
