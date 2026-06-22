CREATE TABLE "app_user" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"username" varchar(64) NOT NULL,
	"display_name" varchar(128) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"role" varchar(16) DEFAULT 'employee' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_user_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "brand" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"name" varchar(128) NOT NULL,
	"name_fa" varchar(128),
	"country" varchar(64),
	"is_own_brand" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "brand_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "customer" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"phone" varchar(20) NOT NULL,
	"first_name" varchar(64),
	"last_name" varchar(64),
	"customer_type" varchar(16) DEFAULT 'retail' NOT NULL,
	"introduced_by" bigint,
	"address_line" varchar(255),
	"city" varchar(64),
	"credit_limit_rial" bigint DEFAULT 0 NOT NULL,
	"credit_net_days" integer DEFAULT 0 NOT NULL,
	"balance_rial" bigint DEFAULT 0 NOT NULL,
	"default_price_tier" varchar(16) DEFAULT 'retail' NOT NULL,
	"economic_code" varchar(20),
	"national_id" varchar(20),
	"postal_code" varchar(10),
	"birth_jyear" smallint,
	"birth_jmonth" smallint,
	"birth_jday" smallint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customer_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE "delivery_note" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"invoice_id" bigint NOT NULL,
	"supplier_id" bigint,
	"delivery_no" varchar(48) NOT NULL,
	"driver_name" varchar(128),
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"note" varchar(200),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"kind" varchar(16) NOT NULL,
	"title" varchar(200) NOT NULL,
	"jyear" smallint NOT NULL,
	"jmonth" smallint NOT NULL,
	"jday" smallint NOT NULL,
	"amount_rial" bigint,
	"customer_id" bigint,
	"status" varchar(12) DEFAULT 'pending' NOT NULL,
	"note" varchar(300),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "format" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"code" varchar(24) NOT NULL,
	"name_fa" varchar(64) NOT NULL,
	"nominal_w_cm" numeric(6, 2),
	"nominal_h_cm" numeric(6, 2),
	"is_shaped" boolean DEFAULT false NOT NULL,
	CONSTRAINT "format_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "installer" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"name" varchar(128) NOT NULL,
	"phone" varchar(20),
	"default_commission_pct" numeric(5, 2) DEFAULT '5.00' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "installer_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE "inventory" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"sku_id" bigint NOT NULL,
	"lot_id" bigint,
	"location_id" bigint NOT NULL,
	"qty_on_hand" numeric(14, 3) DEFAULT '0' NOT NULL,
	"qty_reserved" numeric(14, 3) DEFAULT '0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoice" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"invoice_no" varchar(32) NOT NULL,
	"customer_id" bigint,
	"salesperson_id" bigint,
	"status" varchar(20) DEFAULT 'draft' NOT NULL,
	"subtotal_rial" bigint DEFAULT 0 NOT NULL,
	"discount_rial" bigint DEFAULT 0 NOT NULL,
	"vat_rate" numeric(5, 4) DEFAULT '0.1000' NOT NULL,
	"vat_rial" bigint DEFAULT 0 NOT NULL,
	"total_rial" bigint DEFAULT 0 NOT NULL,
	"paid_rial" bigint DEFAULT 0 NOT NULL,
	"installer_id" bigint,
	"moadian_inty" smallint DEFAULT 1,
	"moadian_inp" smallint DEFAULT 1,
	"moadian_ins" smallint DEFAULT 1,
	"moadian_setm" smallint,
	"tax_submission_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"confirmed_at" timestamp with time zone,
	CONSTRAINT "invoice_invoice_no_unique" UNIQUE("invoice_no")
);
--> statement-breakpoint
CREATE TABLE "invoice_line" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"invoice_id" bigint NOT NULL,
	"sku_id" bigint NOT NULL,
	"lot_id" bigint,
	"uom_id" bigint NOT NULL,
	"qty" numeric(14, 3) NOT NULL,
	"sqm_to_cover" numeric(12, 4),
	"waste_pct" numeric(5, 4),
	"sqm_ordered" numeric(12, 4),
	"boxes_ordered" integer,
	"unit_price_rial" bigint NOT NULL,
	"cost_rial" bigint,
	"discount_pct" numeric(5, 2) DEFAULT '0' NOT NULL,
	"discount_rial" bigint DEFAULT 0 NOT NULL,
	"vat_rate" numeric(5, 4) DEFAULT '0.1000' NOT NULL,
	"vat_rial" bigint DEFAULT 0 NOT NULL,
	"line_total_rial" bigint NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoice_tax_submission" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"invoice_id" bigint NOT NULL,
	"submission_status" varchar(16) DEFAULT 'queued' NOT NULL,
	"tax_reference_code" varchar(64),
	"taxid" char(22),
	"fiscal_invoice_uid" varchar(64),
	"reject_code" varchar(16),
	"submitted_at" timestamp with time zone,
	"deadline_at" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	"response_payload" varchar(4000),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "location" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"code" varchar(24) NOT NULL,
	"name_fa" varchar(64) NOT NULL,
	"is_sellable" boolean DEFAULT true NOT NULL,
	CONSTRAINT "location_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "lot" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"sku_id" bigint NOT NULL,
	"lot_code" varchar(48) NOT NULL,
	"caliber" varchar(8),
	"production_date" timestamp with time zone,
	"received_at" timestamp with time zone,
	"landed_cost_rial" bigint
);
--> statement-breakpoint
CREATE TABLE "message_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"customer_id" bigint NOT NULL,
	"channel" varchar(16) NOT NULL,
	"kind" varchar(16) DEFAULT 'birthday' NOT NULL,
	"body" varchar(400),
	"status" varchar(16) DEFAULT 'sent' NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"invoice_id" bigint NOT NULL,
	"method" varchar(16) NOT NULL,
	"amount_rial" bigint NOT NULL,
	"is_deposit" boolean DEFAULT false NOT NULL,
	"pos_receipt_ref" varchar(64),
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "price_history" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"sku_id" bigint NOT NULL,
	"uom_id" bigint NOT NULL,
	"price_tier" varchar(16) DEFAULT 'retail' NOT NULL,
	"unit_price_rial" bigint NOT NULL,
	"cost_rial" bigint,
	"effective_from" timestamp with time zone NOT NULL,
	"effective_to" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"brand_id" bigint NOT NULL,
	"supplier_id" bigint,
	"name" varchar(128) NOT NULL,
	"name_fa" varchar(128),
	"category" varchar(24) DEFAULT 'tile' NOT NULL,
	"format_id" bigint,
	"photo_url" varchar(512),
	"piece_area_sqm" numeric(8, 4),
	"pieces_per_box" integer,
	"box_sqm" numeric(8, 4),
	"shade_variation" varchar(2),
	"usage" varchar(8),
	"primary_uom_id" bigint NOT NULL,
	"sell_in_uom_id" bigint NOT NULL,
	"shenase_kala" varchar(13),
	"moadian_vat_rate" numeric(5, 4),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "setting" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"key" varchar(64) NOT NULL,
	"value" varchar(1000),
	CONSTRAINT "setting_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "sku" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"product_id" bigint NOT NULL,
	"sku_code" varchar(48) NOT NULL,
	"variant_label" varchar(64),
	"barcode" varchar(64),
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "sku_sku_code_unique" UNIQUE("sku_code")
);
--> statement-breakpoint
CREATE TABLE "supplier" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"name" varchar(128) NOT NULL,
	"phone" varchar(20),
	"lead_time_days" integer
);
--> statement-breakpoint
CREATE TABLE "supplier_ledger" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"supplier_id" bigint NOT NULL,
	"kind" varchar(16) NOT NULL,
	"delta_rial" bigint NOT NULL,
	"note" varchar(200),
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "uom" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"code" varchar(16) NOT NULL,
	"name_fa" varchar(64) NOT NULL,
	"name_en" varchar(64),
	"category" varchar(16) NOT NULL,
	"moadian_code" varchar(8),
	CONSTRAINT "uom_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "customer" ADD CONSTRAINT "customer_introduced_by_installer_id_fk" FOREIGN KEY ("introduced_by") REFERENCES "public"."installer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_note" ADD CONSTRAINT "delivery_note_invoice_id_invoice_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoice"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_note" ADD CONSTRAINT "delivery_note_supplier_id_supplier_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."supplier"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_sku_id_sku_id_fk" FOREIGN KEY ("sku_id") REFERENCES "public"."sku"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_lot_id_lot_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."lot"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_location_id_location_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."location"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_salesperson_id_app_user_id_fk" FOREIGN KEY ("salesperson_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_installer_id_installer_id_fk" FOREIGN KEY ("installer_id") REFERENCES "public"."installer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_invoice_id_invoice_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoice"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_sku_id_sku_id_fk" FOREIGN KEY ("sku_id") REFERENCES "public"."sku"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_lot_id_lot_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."lot"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_uom_id_uom_id_fk" FOREIGN KEY ("uom_id") REFERENCES "public"."uom"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_tax_submission" ADD CONSTRAINT "invoice_tax_submission_invoice_id_invoice_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoice"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lot" ADD CONSTRAINT "lot_sku_id_sku_id_fk" FOREIGN KEY ("sku_id") REFERENCES "public"."sku"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_log" ADD CONSTRAINT "message_log_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_invoice_id_invoice_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoice"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_sku_id_sku_id_fk" FOREIGN KEY ("sku_id") REFERENCES "public"."sku"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_uom_id_uom_id_fk" FOREIGN KEY ("uom_id") REFERENCES "public"."uom"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_brand_id_brand_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brand"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_supplier_id_supplier_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."supplier"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_format_id_format_id_fk" FOREIGN KEY ("format_id") REFERENCES "public"."format"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_primary_uom_id_uom_id_fk" FOREIGN KEY ("primary_uom_id") REFERENCES "public"."uom"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_sell_in_uom_id_uom_id_fk" FOREIGN KEY ("sell_in_uom_id") REFERENCES "public"."uom"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sku" ADD CONSTRAINT "sku_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_ledger" ADD CONSTRAINT "supplier_ledger_supplier_id_supplier_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."supplier"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ix_inventory_sku_loc" ON "inventory" USING btree ("sku_id","location_id");--> statement-breakpoint
CREATE INDEX "ix_invoice_customer" ON "invoice" USING btree ("customer_id","created_at");--> statement-breakpoint
CREATE INDEX "ix_invoice_status" ON "invoice" USING btree ("status");--> statement-breakpoint
CREATE INDEX "ix_invline_sku_lot" ON "invoice_line" USING btree ("sku_id","lot_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_lot_sku_code" ON "lot" USING btree ("sku_id","lot_code");--> statement-breakpoint
CREATE INDEX "ix_payment_invoice" ON "payment" USING btree ("invoice_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_product_brand_name" ON "product" USING btree ("brand_id","name");--> statement-breakpoint
CREATE INDEX "ix_product_brand" ON "product" USING btree ("brand_id","name");