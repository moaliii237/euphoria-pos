// Drizzle schema (Postgres) for the MVP. Ported from SCHEMA.sql in the repo root.
// Invariants: money is BIGINT Rial (mode: number); timestamps are UTC; Jalali is render-time only.
// Multi-brand rule: UNIQUE(brand_id, name) so the same name under two brands stays two products.
// Batch is FIRST-CLASS (its own table), the foundation of the dye-lot warning.

import {
  pgTable, bigserial, bigint, varchar, char, boolean, integer, smallint,
  numeric, timestamp, uniqueIndex, index, text,
} from "drizzle-orm/pg-core";

const money = (name: string) => bigint(name, { mode: "number" }); // Rial integer
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const uom = pgTable("uom", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  code: varchar("code", { length: 16 }).notNull().unique(),
  nameFa: varchar("name_fa", { length: 64 }).notNull(),
  nameEn: varchar("name_en", { length: 64 }),
  category: varchar("category", { length: 16 }).notNull(), // area|count|weight|volume|length
  moadianCode: varchar("moadian_code", { length: 8 }), // sqm = 1645
});

export const format = pgTable("format", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  code: varchar("code", { length: 24 }).notNull().unique(), // '15x15','10x40','hex'
  nameFa: varchar("name_fa", { length: 64 }).notNull(),
  nominalWCm: numeric("nominal_w_cm", { precision: 6, scale: 2 }),
  nominalHCm: numeric("nominal_h_cm", { precision: 6, scale: 2 }),
  isShaped: boolean("is_shaped").notNull().default(false),
});

export const brand = pgTable("brand", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  name: varchar("name", { length: 128 }).notNull().unique(),
  nameFa: varchar("name_fa", { length: 128 }),
  country: varchar("country", { length: 64 }),
  isOwnBrand: boolean("is_own_brand").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const supplier = pgTable("supplier", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  phone: varchar("phone", { length: 20 }),
  leadTimeDays: integer("lead_time_days"),
  // How many days after a purchase we must pay THIS supplier (30/60/90/120…). null = use the
  // shop-wide default. Drives the month-end payables / due-date view for the owner & accountant.
  paymentTermDays: integer("payment_term_days"),
});

export const product = pgTable("product", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  brandId: bigint("brand_id", { mode: "number" }).notNull().references(() => brand.id),
  supplierId: bigint("supplier_id", { mode: "number" }).references(() => supplier.id),
  name: varchar("name", { length: 128 }).notNull(),
  nameFa: varchar("name_fa", { length: 128 }),
  category: varchar("category", { length: 24 }).notNull().default("tile"),
  formatId: bigint("format_id", { mode: "number" }).references(() => format.id),
  photoUrl: varchar("photo_url", { length: 512 }),
  pieceAreaSqm: numeric("piece_area_sqm", { precision: 8, scale: 4 }),
  piecesPerBox: integer("pieces_per_box"),
  boxSqm: numeric("box_sqm", { precision: 8, scale: 4 }),
  shadeVariation: varchar("shade_variation", { length: 2 }), // V0..V4
  usage: varchar("usage", { length: 8 }), // floor|wall|both|outdoor
  primaryUomId: bigint("primary_uom_id", { mode: "number" }).notNull().references(() => uom.id),
  sellInUomId: bigint("sell_in_uom_id", { mode: "number" }).notNull().references(() => uom.id),
  // Moadian: national item code + its registered VAT rate. A line cannot transmit without these.
  shenaseKala: varchar("shenase_kala", { length: 13 }),
  moadianVatRate: numeric("moadian_vat_rate", { precision: 5, scale: 4 }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => ({
  uqBrandName: uniqueIndex("uq_product_brand_name").on(t.brandId, t.name),
  ixBrand: index("ix_product_brand").on(t.brandId, t.name),
}));

export const sku = pgTable("sku", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  productId: bigint("product_id", { mode: "number" }).notNull().references(() => product.id),
  skuCode: varchar("sku_code", { length: 48 }).notNull().unique(),
  variantLabel: varchar("variant_label", { length: 64 }),
  barcode: varchar("barcode", { length: 64 }),
  isActive: boolean("is_active").notNull().default(true),
});

// One catalog product can be bought from SEVERAL suppliers, and each supplier may call the SAME
// tile by a DIFFERENT name (and sell it at a different cost). We keep ONE product (our name, shown
// on the receipt) and map each supplier's own name/code/cost here. The driver's حواله to a given
// supplier's garage then shows THAT supplier's name so the garage recognises the goods.
export const productSupplier = pgTable("product_supplier", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  productId: bigint("product_id", { mode: "number" }).notNull().references(() => product.id),
  supplierId: bigint("supplier_id", { mode: "number" }).notNull().references(() => supplier.id),
  supplierProductName: varchar("supplier_product_name", { length: 128 }), // what THIS supplier calls it
  supplierSku: varchar("supplier_sku", { length: 64 }),                   // their product code
  costRial: money("cost_rial"),                                          // buy price from this supplier
  isPreferred: boolean("is_preferred").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
}, (t) => ({
  uqProductSupplier: uniqueIndex("uq_product_supplier").on(t.productId, t.supplierId),
}));

export const priceHistory = pgTable("price_history", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  skuId: bigint("sku_id", { mode: "number" }).notNull().references(() => sku.id),
  uomId: bigint("uom_id", { mode: "number" }).notNull().references(() => uom.id),
  priceTier: varchar("price_tier", { length: 16 }).notNull().default("retail"),
  unitPriceRial: money("unit_price_rial").notNull(),
  costRial: money("cost_rial"),
  effectiveFrom: ts("effective_from").notNull(),
  effectiveTo: ts("effective_to"), // null = current
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const installer = pgTable("installer", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  phone: varchar("phone", { length: 20 }).unique(),
  defaultCommissionPct: numeric("default_commission_pct", { precision: 5, scale: 2 }).notNull().default("5.00"),
  isActive: boolean("is_active").notNull().default(true),
});

export const customer = pgTable("customer", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  phone: varchar("phone", { length: 20 }).notNull().unique(),
  firstName: varchar("first_name", { length: 64 }),
  lastName: varchar("last_name", { length: 64 }),
  customerType: varchar("customer_type", { length: 16 }).notNull().default("retail"),
  introducedBy: bigint("introduced_by", { mode: "number" }).references(() => installer.id),
  addressLine: varchar("address_line", { length: 255 }),
  city: varchar("city", { length: 64 }),
  creditLimitRial: money("credit_limit_rial").notNull().default(0),
  creditNetDays: integer("credit_net_days").notNull().default(0),
  balanceRial: money("balance_rial").notNull().default(0),
  defaultPriceTier: varchar("default_price_tier", { length: 16 }).notNull().default("retail"),
  // Moadian buyer identity (needed for type-1 B2B invoices).
  economicCode: varchar("economic_code", { length: 20 }),
  nationalId: varchar("national_id", { length: 20 }),
  postalCode: varchar("postal_code", { length: 10 }),
  // Date of birth stored as Jalali parts (Iranians celebrate by the Shamsi date).
  birthJYear: smallint("birth_jyear"),
  birthJMonth: smallint("birth_jmonth"),
  birthJDay: smallint("birth_jday"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

// App users with roles, for access control (developer-admin, owner, accountant, employee).
export const appUser = pgTable("app_user", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  displayName: varchar("display_name", { length: 128 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: varchar("role", { length: 16 }).notNull().default("employee"), // developer | owner | accountant | employee
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});

// Simple key/value settings (sales targets, and later per-user dashboard preferences).
export const setting = pgTable("setting", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  key: varchar("key", { length: 64 }).notNull().unique(),
  value: varchar("value", { length: 1000 }),
});

// The shop's own pre-designed form/letterhead per document type. The uploaded image is stored as a
// base64 data URL in the DB (so it travels with the backup), and printed BEHIND the live data, with
// top/bottom margins so our table clears their header/footer. "چاپ روی سربرگ".
export const printTemplate = pgTable("print_template", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  docType: varchar("doc_type", { length: 24 }).notNull().unique(), // invoice | delivery
  imageData: text("image_data"),       // data:image/...;base64,....
  mimeType: varchar("mime_type", { length: 64 }),
  enabled: boolean("enabled").notNull().default(true),
  topMm: integer("top_mm").notNull().default(38),     // push our content below the printed header
  bottomMm: integer("bottom_mm").notNull().default(22), // and above the printed footer
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});

// Calendar reminders shown on the home page: driver pickups, cheque due dates (money in/out),
// customer follow-ups. Dated by Jalali so they sit on the Persian calendar.
export const event = pgTable("event", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  kind: varchar("kind", { length: 16 }).notNull(), // driver | cheque_in | cheque_out | customer | note
  title: varchar("title", { length: 200 }).notNull(),
  jyear: smallint("jyear").notNull(),
  jmonth: smallint("jmonth").notNull(),
  jday: smallint("jday").notNull(),
  amountRial: bigint("amount_rial", { mode: "number" }), // for cheques
  customerId: bigint("customer_id", { mode: "number" }).references(() => customer.id),
  status: varchar("status", { length: 12 }).notNull().default("pending"), // pending | done
  note: varchar("note", { length: 300 }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});

// Log of messages sent to customers (birthday greetings etc), so we do not double-send.
export const messageLog = pgTable("message_log", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  customerId: bigint("customer_id", { mode: "number" }).notNull().references(() => customer.id),
  channel: varchar("channel", { length: 16 }).notNull(), // sms | whatsapp | manual
  kind: varchar("kind", { length: 16 }).notNull().default("birthday"),
  body: varchar("body", { length: 400 }),
  status: varchar("status", { length: 16 }).notNull().default("sent"), // sent | stub | failed
  at: ts("at").notNull().defaultNow(),
});

export const lot = pgTable("lot", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  skuId: bigint("sku_id", { mode: "number" }).notNull().references(() => sku.id),
  lotCode: varchar("lot_code", { length: 48 }).notNull(), // printed on the box
  caliber: varchar("caliber", { length: 8 }),
  productionDate: ts("production_date"),
  receivedAt: ts("received_at"),
  landedCostRial: money("landed_cost_rial"),
}, (t) => ({
  uqLot: uniqueIndex("uq_lot_sku_code").on(t.skuId, t.lotCode),
}));

export const location = pgTable("location", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  code: varchar("code", { length: 24 }).notNull().unique(),
  nameFa: varchar("name_fa", { length: 64 }).notNull(),
  isSellable: boolean("is_sellable").notNull().default(true),
});

export const inventory = pgTable("inventory", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  skuId: bigint("sku_id", { mode: "number" }).notNull().references(() => sku.id),
  lotId: bigint("lot_id", { mode: "number" }).references(() => lot.id),
  locationId: bigint("location_id", { mode: "number" }).notNull().references(() => location.id),
  qtyOnHand: numeric("qty_on_hand", { precision: 14, scale: 3 }).notNull().default("0"),
  qtyReserved: numeric("qty_reserved", { precision: 14, scale: 3 }).notNull().default("0"),
}, (t) => ({
  ixSkuLoc: index("ix_inventory_sku_loc").on(t.skuId, t.locationId),
}));

export const invoice = pgTable("invoice", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  invoiceNo: varchar("invoice_no", { length: 32 }).notNull().unique(),
  customerId: bigint("customer_id", { mode: "number" }).references(() => customer.id),
  salespersonId: bigint("salesperson_id", { mode: "number" }).references(() => appUser.id), // who made the sale
  status: varchar("status", { length: 20 }).notNull().default("draft"),
  subtotalRial: money("subtotal_rial").notNull().default(0),
  discountRial: money("discount_rial").notNull().default(0),
  vatRate: numeric("vat_rate", { precision: 5, scale: 4 }).notNull().default("0.1000"),
  vatRial: money("vat_rial").notNull().default(0),
  totalRial: money("total_rial").notNull().default(0),
  paidRial: money("paid_rial").notNull().default(0),
  // Human-facing serial, reset per Jalali year. invoiceNo is rendered as "{serialYear}-{serialNo:07}".
  serialYear: smallint("serial_year"),
  serialNo: integer("serial_no"),
  installerId: bigint("installer_id", { mode: "number" }).references(() => installer.id),
  // Moadian descriptors.
  moadianInty: smallint("moadian_inty").default(1), // 1=B2B, 2=B2C
  moadianInp: smallint("moadian_inp").default(1),
  moadianIns: smallint("moadian_ins").default(1),
  moadianSetm: smallint("moadian_setm"),
  taxSubmissionId: bigint("tax_submission_id", { mode: "number" }),
  createdAt: ts("created_at").notNull().defaultNow(),
  confirmedAt: ts("confirmed_at"),
}, (t) => ({
  ixCustomer: index("ix_invoice_customer").on(t.customerId, t.createdAt),
  ixStatus: index("ix_invoice_status").on(t.status),
}));

export const invoiceLine = pgTable("invoice_line", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  invoiceId: bigint("invoice_id", { mode: "number" }).notNull().references(() => invoice.id),
  skuId: bigint("sku_id", { mode: "number" }).notNull().references(() => sku.id),
  lotId: bigint("lot_id", { mode: "number" }).references(() => lot.id),
  uomId: bigint("uom_id", { mode: "number" }).notNull().references(() => uom.id),
  qty: numeric("qty", { precision: 14, scale: 3 }).notNull(),
  sqmToCover: numeric("sqm_to_cover", { precision: 12, scale: 4 }),
  wastePct: numeric("waste_pct", { precision: 5, scale: 4 }),
  sqmOrdered: numeric("sqm_ordered", { precision: 12, scale: 4 }),
  boxesOrdered: integer("boxes_ordered"),
  unitPriceRial: money("unit_price_rial").notNull(),
  costRial: money("cost_rial"),
  discountPct: numeric("discount_pct", { precision: 5, scale: 2 }).notNull().default("0"),
  discountRial: money("discount_rial").notNull().default(0),
  vatRate: numeric("vat_rate", { precision: 5, scale: 4 }).notNull().default("0.1000"),
  vatRial: money("vat_rial").notNull().default(0),
  lineTotalRial: money("line_total_rial").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
}, (t) => ({
  ixSkuLot: index("ix_invline_sku_lot").on(t.skuId, t.lotId), // powers the dye-lot warning
}));

export const payment = pgTable("payment", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  invoiceId: bigint("invoice_id", { mode: "number" }).notNull().references(() => invoice.id),
  method: varchar("method", { length: 16 }).notNull(), // cash|card|transfer|cheque|credit
  amountRial: money("amount_rial").notNull(),
  isDeposit: boolean("is_deposit").notNull().default(false),
  posReceiptRef: varchar("pos_receipt_ref", { length: 64 }), // Shaparak terminal ref
  receivedAt: ts("received_at").notNull().defaultNow(),
}, (t) => ({
  ixInvoice: index("ix_payment_invoice").on(t.invoiceId),
}));

// Supplier account ledger. Tracks what we owe each supplier and what we have paid, so the
// owner always sees the outstanding payable. deltaRial: purchase = + (we owe more), payment = - (paid).
export const supplierLedger = pgTable("supplier_ledger", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  supplierId: bigint("supplier_id", { mode: "number" }).notNull().references(() => supplier.id),
  kind: varchar("kind", { length: 16 }).notNull(), // purchase | payment | adjust
  deltaRial: bigint("delta_rial", { mode: "number" }).notNull(), // signed: +owe, -paid
  // When kind=purchase and the goods came in against a sale, link it + its payment due date
  // (purchase date + supplier's payment-term days) so the owner sees what falls due each month.
  invoiceId: bigint("invoice_id", { mode: "number" }).references(() => invoice.id),
  dueAt: timestamp("due_at", { withTimezone: true, mode: "date" }),
  note: varchar("note", { length: 200 }),
  at: timestamp("at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});

// Supplier warehouse release note (حواله انبار). The number the driver takes to the supplier's
// garage to collect the goods for this sale. One per invoice (extensible to many later).
export const deliveryNote = pgTable("delivery_note", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  invoiceId: bigint("invoice_id", { mode: "number" }).notNull().references(() => invoice.id),
  supplierId: bigint("supplier_id", { mode: "number" }).references(() => supplier.id), // which garage
  deliveryNo: varchar("delivery_no", { length: 48 }).notNull(), // OUR havale serial "{year}-{seq:07}"
  // Human-facing serial for the حواله, reset per Jalali year (parallel to the invoice serial).
  serialYear: smallint("serial_year"),
  serialNo: integer("serial_no"),
  // The supplier's OWN havale/release number, as written on their paperwork (entered by the user).
  supplierDeliveryNo: varchar("supplier_delivery_no", { length: 48 }),
  driverName: varchar("driver_name", { length: 128 }),
  // The transport: which driver, from which carrier company, on which vehicle. Shown clean on the
  // receipt + حواله so everyone knows who is moving the goods.
  carrierCompany: varchar("carrier_company", { length: 128 }),
  driverPhone: varchar("driver_phone", { length: 20 }),
  vehiclePlate: varchar("vehicle_plate", { length: 24 }),
  status: varchar("status", { length: 16 }).notNull().default("pending"), // pending | picked_up
  note: varchar("note", { length: 200 }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow(),
});

export const invoiceTaxSubmission = pgTable("invoice_tax_submission", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  invoiceId: bigint("invoice_id", { mode: "number" }).notNull().references(() => invoice.id),
  submissionStatus: varchar("submission_status", { length: 16 }).notNull().default("queued"),
  taxReferenceCode: varchar("tax_reference_code", { length: 64 }),
  taxid: char("taxid", { length: 22 }), // شماره منحصر به فرد مالیاتی
  fiscalInvoiceUid: varchar("fiscal_invoice_uid", { length: 64 }), // our idempotency key
  rejectCode: varchar("reject_code", { length: 16 }),
  submittedAt: ts("submitted_at"),
  deadlineAt: ts("deadline_at"), // 12-day window
  attempts: integer("attempts").notNull().default(0),
  responsePayload: varchar("response_payload", { length: 4000 }),
  createdAt: ts("created_at").notNull().defaultNow(),
});
