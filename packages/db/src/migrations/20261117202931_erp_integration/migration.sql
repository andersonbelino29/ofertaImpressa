ALTER TYPE "promotion_source" ADD VALUE 'erp_api';--> statement-breakpoint
CREATE TABLE "erp_connections" (
	"organization_id" uuid PRIMARY KEY,
	"provider" text DEFAULT 'sysmo' NOT NULL,
	"base_url" text NOT NULL,
	"username" text NOT NULL,
	"password_cipher" text NOT NULL,
	"partner_key" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"store_codes" jsonb DEFAULT '[]' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "erp_products" (
	"organization_id" uuid,
	"code" text,
	"description" text NOT NULL,
	"unit" text NOT NULL,
	"department" text,
	"gtin" text,
	"fetched_at" timestamp with time zone NOT NULL,
	CONSTRAINT "erp_products_pkey" PRIMARY KEY("organization_id","code")
);
--> statement-breakpoint
CREATE INDEX "erp_products_org_fetched_idx" ON "erp_products" ("organization_id","fetched_at");