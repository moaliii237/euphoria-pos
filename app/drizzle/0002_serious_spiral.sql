CREATE TABLE "print_template" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"doc_type" varchar(24) NOT NULL,
	"image_data" text,
	"mime_type" varchar(64),
	"enabled" boolean DEFAULT true NOT NULL,
	"top_mm" integer DEFAULT 38 NOT NULL,
	"bottom_mm" integer DEFAULT 22 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "print_template_doc_type_unique" UNIQUE("doc_type")
);
--> statement-breakpoint
ALTER TABLE "delivery_note" ADD COLUMN "carrier_company" varchar(128);--> statement-breakpoint
ALTER TABLE "delivery_note" ADD COLUMN "driver_phone" varchar(20);--> statement-breakpoint
ALTER TABLE "delivery_note" ADD COLUMN "vehicle_plate" varchar(24);