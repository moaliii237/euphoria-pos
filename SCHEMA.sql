-- ============================================================================
-- Dad Tile Shop CRM: Relational Schema (MVP through Phase 2)
-- ============================================================================
-- Portable DDL targeting BOTH PostgreSQL 17 (web/self-host path) and SQLite
-- (desktop path). Where the engines diverge, the canonical statement is given
-- and a comment notes the per-engine variant.
--
-- Conventions:
--  - Money: always BIGINT storing RIAL as integer. Never float, never Toman.
--    Display layer divides by 10 to show Toman.
--  - Quantities/areas: DECIMAL(p,s). SQLite stores DECIMAL as NUMERIC affinity
--    (REAL/INTEGER). For exact month-end sqm totals, round at app layer or use
--    integer milli-sqm. Money is safe (BIGINT). See caveats at the bottom.
--  - Timestamps: stored ISO-8601 UTC. PG TIMESTAMPTZ; SQLite TEXT holding
--    'YYYY-MM-DDTHH:MM:SSZ'. NEVER store a Jalali string. Jalali is render-time only.
--  - Enums: VARCHAR + CHECK (portable; lets you add states without ALTER TYPE).
--  - PKs: BIGINT surrogate. PG: GENERATED ALWAYS AS IDENTITY. SQLite: INTEGER
--    PRIMARY KEY AUTOINCREMENT.
--  - Append-only tables (price_history, stock_movement, payment, sales_return,
--    invoice_tax_submission, audit_log) are NEVER destructively updated.
-- ============================================================================


-- ============================================================================
-- 0. REFERENCE / LOOKUP TABLES
-- ============================================================================

-- Units of measure. Seed: sqm, box, piece, kg, bag, bucket, pack, m_linear, pallet.
CREATE TABLE uom (
  id            BIGINT       PRIMARY KEY,   -- PG: GENERATED ALWAYS AS IDENTITY | SQLite: INTEGER PRIMARY KEY AUTOINCREMENT
  code          VARCHAR(16)  NOT NULL UNIQUE,  -- 'sqm','box','piece','kg','bag','bucket','pack','m_linear'
  name_fa       VARCHAR(64)  NOT NULL,         -- Persian label shown in UI
  name_en       VARCHAR(64),
  category      VARCHAR(16)  NOT NULL,         -- 'area','count','weight','volume','length'
  moadian_code  VARCHAR(8)                     -- Moadian unit code (sqm=1645 متر مربع, etc.); required on every transmitted line
);

-- Tile nominal formats / shapes. Seed: 15x15, 10x40, 7.5x30, 60x60, hex, picket, fishscale, mosaic.
CREATE TABLE format (
  id            BIGINT       PRIMARY KEY,
  code          VARCHAR(24)  NOT NULL UNIQUE,  -- '15x15','10x40','hex','picket'
  name_fa       VARCHAR(64)  NOT NULL,
  nominal_w_cm  DECIMAL(6,2),                  -- nominal, NOT the caliber actual
  nominal_h_cm  DECIMAL(6,2),
  is_shaped     BOOLEAN      NOT NULL DEFAULT FALSE  -- hex/picket/fishscale TRUE -> higher default waste
);

-- Warehouses / locations. At minimum showroom + storeroom.
CREATE TABLE location (
  id            BIGINT       PRIMARY KEY,
  code          VARCHAR(24)  NOT NULL UNIQUE,  -- 'SHOWROOM','STORE','TRANSIT'
  name_fa       VARCHAR(64)  NOT NULL,
  is_sellable   BOOLEAN      NOT NULL DEFAULT TRUE  -- TRANSIT not directly sellable
);


-- ============================================================================
-- 1. USERS & ROLES (owner vs clerk)
-- ============================================================================

CREATE TABLE app_user (
  id              BIGINT       PRIMARY KEY,
  username        VARCHAR(64)  NOT NULL UNIQUE,
  display_name    VARCHAR(128) NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,        -- argon2/bcrypt; auth rolled locally (Auth0 paid is sanctioned)
  role            VARCHAR(16)  NOT NULL DEFAULT 'clerk'
                    CHECK (role IN ('owner','clerk','warehouse')),
  -- owner: sees margins, cost, AR, voids. clerk: sells, sees price not cost. warehouse: picking only.
  is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()  -- SQLite: TEXT, default (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);


-- ============================================================================
-- 2. BRANDS (own-brand flag) and SUPPLIERS
-- ============================================================================

CREATE TABLE brand (
  id            BIGINT       PRIMARY KEY,
  name          VARCHAR(128) NOT NULL UNIQUE,   -- e.g. 'DadFactory', 'Marca Corona'
  name_fa       VARCHAR(128),                   -- Persian transliteration for search
  country       VARCHAR(64),
  is_own_brand  BOOLEAN      NOT NULL DEFAULT FALSE,  -- TRUE = the family factory's own brand
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Supplier of a resold brand (for cost capture / margin). A brand may be supplied by one vendor.
CREATE TABLE supplier (
  id            BIGINT       PRIMARY KEY,
  name          VARCHAR(128) NOT NULL,
  phone         VARCHAR(20),
  lead_time_days INT,
  notes         TEXT
);


-- ============================================================================
-- 3. PRODUCTS & SKUs
--    Multi-brand rule: same name under two brands = TWO product rows = TWO skus.
--    A product is the catalog card. A sku is the sellable/stockable variant of it.
-- ============================================================================

CREATE TABLE product (
  id              BIGINT       PRIMARY KEY,
  brand_id        BIGINT       NOT NULL REFERENCES brand(id),
  supplier_id     BIGINT       REFERENCES supplier(id),  -- NULL for own-brand
  name            VARCHAR(128) NOT NULL,        -- 'Mocha 60x60'
  name_fa         VARCHAR(128),
  category        VARCHAR(24)  NOT NULL DEFAULT 'tile'
                    CHECK (category IN ('tile','glue','grout','spacer','clip','trim','accessory','other')),
  format_id       BIGINT       REFERENCES format(id),  -- NULL for non-tile accessories
  photo_url       VARCHAR(512),

  -- Tile geometry (NULL for accessories). piece_area_sqm & box_sqm are DENORMALISED, recompute on edit.
  piece_length_cm DECIMAL(6,2),
  piece_width_cm  DECIMAL(6,2),
  piece_area_sqm  DECIMAL(8,4),                 -- (len*wid)/10000
  pieces_per_box  INT,
  box_sqm         DECIMAL(8,4),                 -- pieces_per_box * piece_area_sqm
  boxes_per_pallet INT,

  -- Tile attributes (the pro-customer fields). All NULL-able so accessories skip them.
  shade_variation VARCHAR(2)   CHECK (shade_variation IN ('V0','V1','V2','V3','V4')),
  pei_rating      SMALLINT     CHECK (pei_rating BETWEEN 0 AND 5),
  slip_rating     VARCHAR(3)   CHECK (slip_rating IN ('R9','R10','R11','R12','R13')),
  mohs_hardness   SMALLINT     CHECK (mohs_hardness BETWEEN 1 AND 10),
  usage           VARCHAR(8)   CHECK (usage IN ('floor','wall','both','outdoor')),
  frost_resistant BOOLEAN      NOT NULL DEFAULT FALSE,
  is_rectified    BOOLEAN      NOT NULL DEFAULT FALSE,  -- TRUE=rectified, FALSE=cushion edge

  -- Multi-UoM. primary = stock-keeping unit (smallest sensible), sell = what the clerk enters.
  primary_uom_id  BIGINT       NOT NULL REFERENCES uom(id),  -- tile: 'box'; grout: 'kg'
  sell_in_uom_id  BIGINT       NOT NULL REFERENCES uom(id),  -- tile: 'sqm'; grout: 'bag'
  uom_pack_size   DECIMAL(12,3) NOT NULL DEFAULT 1,          -- 25 (kg per bag), 100 (spacers per pack)

  reorder_point   DECIMAL(12,3),               -- in primary_uom; drives reorder report
  is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),

  -- Moadian e-invoice: the 13-digit national item/service code (شناسه کالا و خدمت) and its registered VAT rate.
  -- A line cannot be transmitted without a valid shenase_kala whose registered rate matches moadian_vat_rate,
  -- or Moadian hard-rejects the whole invoice (errors 0333 / 0344 / 0303301). Look up at stuffid.tax.gov.ir.
  shenase_kala    VARCHAR(13),
  moadian_vat_rate DECIMAL(5,4),               -- the VAT rate registered against that national code (e.g. 0.10)

  -- Same NAME may NOT repeat inside ONE brand, but MAY repeat across brands. This is the multi-brand rule.
  CONSTRAINT uq_product_brand_name UNIQUE (brand_id, name)
);

-- The sellable/stockable identifier. One product -> one or more skus (color/finish variants).
-- For the simplest shops product:sku is 1:1; keeping sku separate future-proofs variants.
CREATE TABLE sku (
  id            BIGINT       PRIMARY KEY,
  product_id    BIGINT       NOT NULL REFERENCES product(id),
  sku_code      VARCHAR(48)  NOT NULL UNIQUE,   -- human/barcode code, globally unique
  variant_label VARCHAR(64),                    -- 'Cream', 'Glossy', NULL if product is single-variant
  barcode       VARCHAR(64),
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE
);


-- ============================================================================
-- 4. PRICE HISTORY (append-only, locked at sale time)
--    NEVER destructively update a price. One row per change. effective_to NULL = current.
-- ============================================================================

CREATE TABLE price_history (
  id              BIGINT       PRIMARY KEY,
  sku_id          BIGINT       NOT NULL REFERENCES sku(id),
  uom_id          BIGINT       NOT NULL REFERENCES uom(id),   -- price is per this uom (per sqm, per bag)
  price_tier      VARCHAR(16)  NOT NULL DEFAULT 'retail'
                    CHECK (price_tier IN ('retail','trade','contractor','wholesale')),
  unit_price_rial BIGINT       NOT NULL,
  cost_rial       BIGINT,                       -- landed/supplier cost for margin (owner-only); NULL ok
  effective_from  TIMESTAMPTZ  NOT NULL,
  effective_to    TIMESTAMPTZ,                  -- NULL = currently in effect
  source          VARCHAR(32),                  -- 'manual','price_list_v23','factory_feed'
  created_by      BIGINT       REFERENCES app_user(id),
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);


-- ============================================================================
-- 5. CUSTOMERS and INSTALLERS
-- ============================================================================

-- Installers/contractors who introduce customers and earn commission.
CREATE TABLE installer (
  id                     BIGINT       PRIMARY KEY,
  name                   VARCHAR(128) NOT NULL,
  phone                  VARCHAR(20)  UNIQUE,
  default_commission_pct DECIMAL(5,2) NOT NULL DEFAULT 5.00,  -- percent, e.g. 5.00 = 5%
  is_active              BOOLEAN      NOT NULL DEFAULT TRUE,
  notes                  TEXT
);

CREATE TABLE customer (
  id              BIGINT       PRIMARY KEY,
  phone           VARCHAR(20)  NOT NULL UNIQUE,  -- normalised E.164 '+98...'; UNIQUE is the dedupe key
  first_name      VARCHAR(64),
  last_name       VARCHAR(64),
  customer_type   VARCHAR(16)  NOT NULL DEFAULT 'retail'
                    CHECK (customer_type IN ('retail','installer','contractor','wholesale')),
  -- 'introduced_by' is the installer who brought them. Drives commission default + loyalty.
  introduced_by   BIGINT       REFERENCES installer(id),
  address_line    VARCHAR(255),
  city            VARCHAR(64),
  -- Credit terms: net days + a hard limit. balance is DERIVED (sum of unpaid invoices) but cached.
  credit_limit_rial  BIGINT    NOT NULL DEFAULT 0,
  credit_net_days    INT       NOT NULL DEFAULT 0,    -- 0 = cash only, 30 = net-30
  balance_rial    BIGINT       NOT NULL DEFAULT 0,    -- cached AR; recomputed from payments/invoices
  default_price_tier VARCHAR(16) NOT NULL DEFAULT 'retail'
                    CHECK (default_price_tier IN ('retail','trade','contractor','wholesale')),

  -- Moadian buyer identity. Required to issue a type-1 (B2B) invoice for the VAT-credit trade segment.
  -- NULL for a B2C walk-in (final consumer / مصرف کننده نهایی), which uses a type-2 invoice.
  economic_code   VARCHAR(20),                 -- buyer کد اقتصادی
  national_id     VARCHAR(20),                 -- buyer شناسه ملی (legal) or کد ملی (natural)
  postal_code     VARCHAR(10),                 -- buyer کد پستی (Moadian requires it on type-1)
  buyer_type_code VARCHAR(4),                  -- Moadian buyer type (tob): legal / natural / consumer

  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  notes           TEXT
);


-- ============================================================================
-- 6. LOTS / BATCHES (first-class; the dye-lot warning hinges on this)
-- ============================================================================

CREATE TABLE lot (
  id              BIGINT       PRIMARY KEY,
  sku_id          BIGINT       NOT NULL REFERENCES sku(id),
  lot_code        VARCHAR(48)  NOT NULL,         -- printed on the box, e.g. 'L23-A07-2025-04'
  supplier_lot_ref VARCHAR(64),                  -- the supplier's own code if different
  caliber         VARCHAR(8),                    -- size class within nominal; same lot != same caliber guaranteed
  production_date TIMESTAMPTZ,
  received_at     TIMESTAMPTZ,
  landed_cost_rial BIGINT,                       -- per primary_uom (for P2 lot-based costing)
  notes           TEXT,
  CONSTRAINT uq_lot_sku_code UNIQUE (sku_id, lot_code)  -- same lot_code can repeat across different skus
);


-- ============================================================================
-- 7. INVENTORY (stock per sku, per lot, per location)
--    Stock counted in primary_uom (tile: boxes). sqm DERIVED via product.box_sqm.
--    on_hand is a cached projection of the append-only stock_movement ledger.
-- ============================================================================

CREATE TABLE inventory (
  id              BIGINT       PRIMARY KEY,
  sku_id          BIGINT       NOT NULL REFERENCES sku(id),
  lot_id          BIGINT       REFERENCES lot(id),    -- NULL allowed for non-lot-tracked accessories
  location_id     BIGINT       NOT NULL REFERENCES location(id),
  qty_on_hand     DECIMAL(14,3) NOT NULL DEFAULT 0,   -- in primary_uom (boxes for tile, kg for grout)
  qty_reserved    DECIMAL(14,3) NOT NULL DEFAULT 0,   -- held against open quotes (P2 lot reservation)
  last_count_at   TIMESTAMPTZ,
  -- qty_available = qty_on_hand - qty_reserved (computed in queries, not stored)
  CONSTRAINT uq_inventory_sku_lot_loc UNIQUE (sku_id, lot_id, location_id)
);

-- Append-only movement ledger. Every receipt, sale, return, adjustment, transfer writes a row.
-- inventory.qty_on_hand is the running sum; treat this table as the source of truth.
CREATE TABLE stock_movement (
  id              BIGINT       PRIMARY KEY,
  sku_id          BIGINT       NOT NULL REFERENCES sku(id),
  lot_id          BIGINT       REFERENCES lot(id),
  location_id     BIGINT       NOT NULL REFERENCES location(id),
  delta_qty       DECIMAL(14,3) NOT NULL,        -- + receipt/return-to-stock, - sale/transfer-out
  reason          VARCHAR(24)  NOT NULL
                    CHECK (reason IN ('receipt','sale','return','cancel','adjust','transfer','count')),
  ref_invoice_id  BIGINT,                        -- FK added after invoice table (see ALTER below)
  ref_return_id   BIGINT,
  moved_by        BIGINT       REFERENCES app_user(id),
  at              TIMESTAMPTZ  NOT NULL DEFAULT now(),
  notes           TEXT
);


-- ============================================================================
-- 8. INVOICES (rich state machine + Jalali display note)
-- ============================================================================
-- STATE semantics:
--   draft             clerk still building it; nothing reserved, nothing posted
--   quote             printed "hold"; customer might return; NO stock decremented (P2: may reserve a lot)
--   confirmed_paid    sale, paid in full; stock decremented
--   confirmed_deposit sale, deposit taken, balance pending (AR open); stock decremented
--   delivered         goods left the warehouse (post-sale milestone)
--   returned          full/partial return AFTER delivery; see sales_return for the event
--   cancelled         voided BEFORE delivery; stock returns to shelf; distinct from returned
--   voided            admin correction of a posted invoice (audit-only reversal, not a customer event)

CREATE TABLE invoice (
  id              BIGINT       PRIMARY KEY,
  invoice_no      VARCHAR(32)  NOT NULL UNIQUE,  -- shop-facing sequential number
  customer_id     BIGINT       REFERENCES customer(id),  -- NULL allowed for anonymous walk-in cash sale
  salesperson_id  BIGINT       REFERENCES app_user(id),
  status          VARCHAR(20)  NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft','quote','confirmed_paid','confirmed_deposit',
                                      'delivered','returned','cancelled','voided')),

  -- Money. All Rial integer. Totals are SNAPSHOTS, computed from lines at confirm time.
  subtotal_rial   BIGINT       NOT NULL DEFAULT 0,   -- sum of line_total before invoice-level discount/vat
  discount_rial   BIGINT       NOT NULL DEFAULT 0,   -- invoice-level discount (lines also have their own)
  vat_rate        DECIMAL(5,4) NOT NULL DEFAULT 0.1000,  -- 0.10 = 10% (Iran 2026); override per invoice
  vat_rial        BIGINT       NOT NULL DEFAULT 0,
  total_rial      BIGINT       NOT NULL DEFAULT 0,   -- subtotal - discount + vat
  paid_rial       BIGINT       NOT NULL DEFAULT 0,   -- cached sum of payments; balance = total - paid

  -- Installer commission context (per-invoice override of installer default).
  installer_id    BIGINT       REFERENCES installer(id),
  commission_pct  DECIMAL(5,2),
  commission_base VARCHAR(16)  CHECK (commission_base IN ('tile_only','tile_plus_acc')),

  -- Quote lifecycle.
  quote_expires_at TIMESTAMPTZ,                  -- for status='quote'
  delivered_at    TIMESTAMPTZ,

  -- Tax e-invoice hook (Moadian). FK to the submission stub.
  tax_submission_id BIGINT,                      -- FK added via ALTER after tax table

  -- Moadian invoice descriptors (sent in the header of every transmitted invoice).
  moadian_inty    SMALLINT     DEFAULT 1 CHECK (moadian_inty IN (1,2)),  -- invoice type: 1=B2B, 2=B2C final consumer
  moadian_inp     SMALLINT     DEFAULT 1,         -- pattern (الگو): 1=فروش (sale). Tile shop uses 1.
  moadian_ins     SMALLINT     DEFAULT 1,         -- subject (موضوع): 1=اصلی (original), 2=اصلاحی, 3=ابطالی, 4=برگشت از فروش
  moadian_setm    SMALLINT,                       -- settlement type (روش تسویه): 1=نقد cash, 2=نسیه credit, 3=mixed

  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),  -- UTC. Jalali label is RENDER-TIME ONLY.
  confirmed_at    TIMESTAMPTZ,
  created_by      BIGINT       REFERENCES app_user(id),
  notes           TEXT
);

-- Authoritative state-transition log (audit trail for the rich state machine).
CREATE TABLE invoice_status_history (
  id            BIGINT       PRIMARY KEY,
  invoice_id    BIGINT       NOT NULL REFERENCES invoice(id),
  from_status   VARCHAR(20),
  to_status     VARCHAR(20)  NOT NULL,
  changed_by    BIGINT       REFERENCES app_user(id),
  changed_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  reason        TEXT
);


-- ============================================================================
-- 9. INVOICE LINES
--    sqm_to_cover vs sqm_ordered, cutting waste, box rounding, price snapshot, line discount, vat.
-- ============================================================================

CREATE TABLE invoice_line (
  id              BIGINT       PRIMARY KEY,
  invoice_id      BIGINT       NOT NULL REFERENCES invoice(id),
  sku_id          BIGINT       NOT NULL REFERENCES sku(id),
  lot_id          BIGINT       REFERENCES lot(id),     -- NULL for quotes/accessories; set when a lot is picked
  location_id     BIGINT       REFERENCES location(id),-- which warehouse this line ships from

  -- UoM the clerk transacted in (tile: 'sqm' or 'box'; grout: 'bag').
  uom_id          BIGINT       NOT NULL REFERENCES uom(id),
  qty             DECIMAL(14,3) NOT NULL,              -- in uom_id units (the headline qty)

  -- Tile-specific quantity math (NULL for non-tile lines):
  sqm_to_cover    DECIMAL(12,4),                       -- customer's measured area ("I need 25 sqm")
  waste_pct       DECIMAL(5,4),                        -- 0.10 = 10%; default from format/settings, overridable
  sqm_ordered     DECIMAL(12,4),                       -- = ceil(to_cover*(1+waste)/box_sqm)*box_sqm
  boxes_ordered   INT,                                 -- the whole-box count actually picked

  -- Price snapshot. LOCKED at line creation. NEVER recompute from price_history later.
  unit_price_rial BIGINT       NOT NULL,               -- per uom_id
  price_history_id BIGINT      REFERENCES price_history(id),  -- provenance of the snapshot
  cost_rial       BIGINT,                              -- snapshot cost for margin (owner-only)

  -- Discounts: BOTH amount AND pct stored (redundant on purpose, kills rounding fights).
  discount_pct    DECIMAL(5,2) NOT NULL DEFAULT 0,     -- 5.00 = 5%
  discount_rial   BIGINT       NOT NULL DEFAULT 0,     -- absolute applied discount on this line

  -- VAT at line level (per-line override capability).
  vat_rate        DECIMAL(5,4) NOT NULL DEFAULT 0.1000,
  vat_rial        BIGINT       NOT NULL DEFAULT 0,

  line_total_rial BIGINT       NOT NULL,               -- (qty*unit_price - discount); vat added at rollup
  is_special_order BOOLEAN     NOT NULL DEFAULT FALSE,  -- TRUE = drop-ship from factory, not from stock
  sort_order      INT          NOT NULL DEFAULT 0
);


-- ============================================================================
-- 10. PAYMENTS (method, amount, installments, partial). Append-only.
-- ============================================================================

CREATE TABLE payment (
  id              BIGINT       PRIMARY KEY,
  invoice_id      BIGINT       NOT NULL REFERENCES invoice(id),
  method          VARCHAR(16)  NOT NULL
                    CHECK (method IN ('cash','card','transfer','cheque','credit')),
  -- 'card' = Shaparak POS terminal; store the terminal receipt ref, not a gateway txn.
  amount_rial     BIGINT       NOT NULL,               -- can be negative for a refund payment line
  is_deposit      BOOLEAN      NOT NULL DEFAULT FALSE,
  installment_no  INT,                                 -- 1,2,3 for tranche payments; NULL for single
  installment_of  INT,                                 -- total tranches planned
  pos_receipt_ref VARCHAR(64),                         -- Shaparak/Saman/Mellat terminal ref for reconciliation
  cheque_due_at   TIMESTAMPTZ,                         -- for post-dated cheques
  received_by     BIGINT       REFERENCES app_user(id),
  received_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  notes           TEXT
);


-- ============================================================================
-- 11. RETURNS and CANCELLATIONS (distinct events, distinct impact)
--    CANCELLATION: before delivery. No dedicated row; invoice.status='cancelled'
--                  + stock_movement(reason='cancel') + refund payment if money was taken.
--    RETURN:       after delivery. Own table; per-line qty, condition, restock decision,
--                  possibly-reduced credit (restocking fee / damage). Partial returns normal.
-- ============================================================================

CREATE TABLE sales_return (
  id              BIGINT       PRIMARY KEY,
  invoice_id      BIGINT       NOT NULL REFERENCES invoice(id),
  return_no       VARCHAR(32)  NOT NULL UNIQUE,
  return_type     VARCHAR(16)  NOT NULL DEFAULT 'return'
                    CHECK (return_type IN ('return','damage_in_transit')),
  total_credit_rial BIGINT     NOT NULL DEFAULT 0,      -- amount credited back to customer
  restocking_fee_rial BIGINT   NOT NULL DEFAULT 0,
  processed_by    BIGINT       REFERENCES app_user(id),
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  notes           TEXT
);

CREATE TABLE sales_return_line (
  id              BIGINT       PRIMARY KEY,
  return_id       BIGINT       NOT NULL REFERENCES sales_return(id),
  invoice_line_id BIGINT       NOT NULL REFERENCES invoice_line(id),
  sku_id          BIGINT       NOT NULL REFERENCES sku(id),
  lot_id          BIGINT       REFERENCES lot(id),       -- the SAME lot must return to the SAME lot bucket
  qty_returned    DECIMAL(14,3) NOT NULL,                -- in the line's uom
  boxes_returned  INT,
  restock         BOOLEAN      NOT NULL DEFAULT TRUE,     -- FALSE if damaged/scrapped -> no stock_movement back
  condition_note  VARCHAR(128),
  credit_rial     BIGINT       NOT NULL DEFAULT 0
);


-- ============================================================================
-- 12. INSTALLER COMMISSIONS (rate, base, payout status)
-- ============================================================================

-- One accrual per invoice that has an installer. Generated at confirm time, settled later.
CREATE TABLE installer_commission (
  id              BIGINT       PRIMARY KEY,
  installer_id    BIGINT       NOT NULL REFERENCES installer(id),
  invoice_id      BIGINT       NOT NULL REFERENCES invoice(id),
  base_rial       BIGINT       NOT NULL,                 -- the base the % applies to (tile_only or tile_plus_acc)
  commission_pct  DECIMAL(5,2) NOT NULL,
  commission_rial BIGINT       NOT NULL,                 -- snapshot = base * pct (locked, not recomputed)
  payout_status   VARCHAR(16)  NOT NULL DEFAULT 'accrued'
                    CHECK (payout_status IN ('accrued','approved','paid','disputed','void')),
  payout_id       BIGINT,                                -- FK to commission_payout, set when paid
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT uq_commission_invoice UNIQUE (invoice_id)   -- one accrual per invoice
);

-- A batch payout settling many accruals (the monthly cheque to the installer).
CREATE TABLE commission_payout (
  id              BIGINT       PRIMARY KEY,
  installer_id    BIGINT       NOT NULL REFERENCES installer(id),
  amount_rial     BIGINT       NOT NULL,
  paid_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  method          VARCHAR(16)  CHECK (method IN ('cash','transfer','cheque')),
  paid_by         BIGINT       REFERENCES app_user(id),
  notes           TEXT
);


-- ============================================================================
-- 13. VAT / MOADIAN e-invoice submission stub
--     Plan from day one even if unused. One row per submission attempt.
-- ============================================================================

CREATE TABLE invoice_tax_submission (
  id                BIGINT       PRIMARY KEY,
  invoice_id        BIGINT       NOT NULL REFERENCES invoice(id),
  submission_status VARCHAR(16)  NOT NULL DEFAULT 'queued'
                      CHECK (submission_status IN ('queued','sent','accepted','rejected','failed')),
  tax_reference_code VARCHAR(64),                  -- the relay/Moadian referenceNumber for this submission
  taxid             CHAR(22),                      -- the 22-char unique tax id (شماره منحصر به فرد مالیاتی)
                      -- length-validate in app or via CHECK (taxid IS NULL OR length(taxid)=22)
  fiscal_invoice_uid VARCHAR(64),                  -- our internal/idempotency UID for this invoice
  reject_code        VARCHAR(16),                  -- Moadian error code on rejection (0333/0344/0303301...) -> worklist
  submitted_at      TIMESTAMPTZ,
  deadline_at        TIMESTAMPTZ,                  -- 12-day transmission deadline (2% penalty if missed)
  attempts          INT          NOT NULL DEFAULT 0,
  response_payload  TEXT,                           -- PG: could be JSONB; SQLite: TEXT holding JSON
  error_text        TEXT,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);


-- ============================================================================
-- 14. SUPPORTING: sample loans, project rooms, ancillary links (P1/P2 hooks)
-- ============================================================================

-- Showroom sample loan tracking (cheap, high-conversion).
CREATE TABLE sample_loan (
  id              BIGINT       PRIMARY KEY,
  customer_id     BIGINT       REFERENCES customer(id),
  sku_id          BIGINT       NOT NULL REFERENCES sku(id),
  lot_id          BIGINT       REFERENCES lot(id),
  pieces          INT          NOT NULL DEFAULT 1,
  loaned_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  due_back_at     TIMESTAMPTZ,
  returned_at     TIMESTAMPTZ,
  condition_on_return VARCHAR(64),
  notes           TEXT
);

-- Multi-room takeoff per quote (P2). Each room rolls up sqm * waste to whole boxes.
CREATE TABLE quote_room (
  id              BIGINT       PRIMARY KEY,
  invoice_id      BIGINT       NOT NULL REFERENCES invoice(id),
  room_name       VARCHAR(64)  NOT NULL,
  sqm_to_cover    DECIMAL(12,4) NOT NULL,
  waste_pct       DECIMAL(5,4) NOT NULL DEFAULT 0.10,
  layout_pattern  VARCHAR(16)  CHECK (layout_pattern IN ('straight','diagonal','hex','picket'))
);

-- Auto-attached ancillaries (BOM-light, P2): tile sku -> suggested accessory sku + formula.
CREATE TABLE product_ancillary (
  id              BIGINT       PRIMARY KEY,
  tile_sku_id     BIGINT       NOT NULL REFERENCES sku(id),
  accessory_sku_id BIGINT      NOT NULL REFERENCES sku(id),
  qty_per_sqm     DECIMAL(10,4) NOT NULL,           -- e.g. 5.0 kg glue per sqm
  accessory_uom_id BIGINT      NOT NULL REFERENCES uom(id),
  CONSTRAINT uq_ancillary UNIQUE (tile_sku_id, accessory_sku_id)
);


-- ============================================================================
-- 15. AUDIT TRAIL (who changed which price, who voided which invoice)
-- ============================================================================

CREATE TABLE audit_log (
  id            BIGINT       PRIMARY KEY,
  actor_id      BIGINT       REFERENCES app_user(id),
  action        VARCHAR(32)  NOT NULL,             -- 'price_change','invoice_void','stock_adjust','login'
  entity_type   VARCHAR(32)  NOT NULL,             -- 'invoice','price_history','inventory'
  entity_id     BIGINT,
  before_json   TEXT,                              -- PG: JSONB
  after_json    TEXT,
  at            TIMESTAMPTZ  NOT NULL DEFAULT now()
);


-- ============================================================================
-- 16. DEFERRED FOREIGN KEYS (resolve forward references)
--     Postgres: these ALTERs work as-is.
--     SQLite: CANNOT ALTER TABLE ADD a FK after creation. Keep the columns
--             without the FK keyword and enforce in app code, OR reorder DDL.
-- ============================================================================

ALTER TABLE stock_movement
  ADD CONSTRAINT fk_movement_invoice FOREIGN KEY (ref_invoice_id) REFERENCES invoice(id);
ALTER TABLE stock_movement
  ADD CONSTRAINT fk_movement_return  FOREIGN KEY (ref_return_id)  REFERENCES sales_return(id);
ALTER TABLE invoice
  ADD CONSTRAINT fk_invoice_taxsub   FOREIGN KEY (tax_submission_id) REFERENCES invoice_tax_submission(id);
ALTER TABLE installer_commission
  ADD CONSTRAINT fk_commission_payout FOREIGN KEY (payout_id) REFERENCES commission_payout(id);


-- ============================================================================
-- 17. INDEXES (highest-value first)
-- ============================================================================

-- (1) THE dye-lot / customer-history index. Powers "what did this customer buy, of which sku, on which lot".
--     Hit on every repeat customer, drives the dye-lot warning. Highest-value index in the schema.
CREATE INDEX ix_invline_sku_lot ON invoice_line (sku_id, lot_id);
CREATE INDEX ix_invoice_customer ON invoice (customer_id, created_at);

-- (2) Stock lookup: "how many boxes of this sku, this location do I have right now".
CREATE INDEX ix_inventory_sku_loc ON inventory (sku_id, location_id);

-- (3) Append-only ledger replay / per-invoice stock reversal.
CREATE INDEX ix_movement_sku_at ON stock_movement (sku_id, at);
CREATE INDEX ix_movement_invoice ON stock_movement (ref_invoice_id);

-- (4) Current-price lookup: find the live price row for a sku/uom/tier (effective_to IS NULL).
--     Partial index; both PG and modern SQLite (3.8+) support this.
CREATE INDEX ix_price_current ON price_history (sku_id, uom_id, price_tier)
  WHERE effective_to IS NULL;

-- Cheap supporting indexes:
CREATE INDEX ix_payment_invoice ON payment (invoice_id);
CREATE INDEX ix_invoice_status  ON invoice (status);
CREATE INDEX ix_product_brand   ON product (brand_id, name);
CREATE INDEX ix_commission_status ON installer_commission (installer_id, payout_status);

-- Optional partial unique to enforce one accessory inventory row per (sku, location) when lot is NULL:
-- CREATE UNIQUE INDEX uq_inv_sku_loc_nolot ON inventory (sku_id, location_id) WHERE lot_id IS NULL;
