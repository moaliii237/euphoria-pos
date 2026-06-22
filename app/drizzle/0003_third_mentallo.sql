ALTER TABLE "delivery_note" ADD COLUMN "serial_year" smallint;--> statement-breakpoint
ALTER TABLE "delivery_note" ADD COLUMN "serial_no" integer;--> statement-breakpoint
ALTER TABLE "delivery_note" ADD COLUMN "supplier_delivery_no" varchar(48);--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "serial_year" smallint;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "serial_no" integer;--> statement-breakpoint
ALTER TABLE "supplier" ADD COLUMN "payment_term_days" integer;--> statement-breakpoint
ALTER TABLE "supplier_ledger" ADD COLUMN "invoice_id" bigint;--> statement-breakpoint
ALTER TABLE "supplier_ledger" ADD COLUMN "due_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "supplier_ledger" ADD CONSTRAINT "supplier_ledger_invoice_id_invoice_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoice"("id") ON DELETE no action ON UPDATE no action;