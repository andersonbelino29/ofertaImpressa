CREATE TYPE "promotion_approval" AS ENUM('pending', 'approved');--> statement-breakpoint
ALTER TABLE "erp_connections" ADD COLUMN "sync_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "promotions" ADD COLUMN "external_code" text;--> statement-breakpoint
ALTER TABLE "promotions" ADD COLUMN "approval" "promotion_approval" DEFAULT 'approved'::"promotion_approval" NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "promotions_org_store_external_uidx" ON "promotions" ("organization_id","store_id","external_code") WHERE "external_code" is not null;