CREATE TYPE "whatsapp_connection_mode" AS ENUM('normal', 'coexistence');--> statement-breakpoint
CREATE TYPE "whatsapp_connection_status" AS ENUM('pending', 'connected', 'disconnected', 'error');--> statement-breakpoint
CREATE TYPE "whatsapp_template_category" AS ENUM('marketing', 'utility');--> statement-breakpoint
CREATE TYPE "whatsapp_template_status" AS ENUM('pending', 'approved', 'rejected', 'paused', 'disabled');--> statement-breakpoint
CREATE TABLE "whatsapp_connections" (
	"organization_id" uuid PRIMARY KEY,
	"mode" "whatsapp_connection_mode" NOT NULL,
	"status" "whatsapp_connection_status" DEFAULT 'pending'::"whatsapp_connection_status" NOT NULL,
	"connection_id" text,
	"phone_number" text,
	"webhook_token_hash" text NOT NULL,
	"connected_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "whatsapp_templates" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"language" text NOT NULL,
	"category" "whatsapp_template_category" NOT NULL,
	"status" "whatsapp_template_status" DEFAULT 'pending'::"whatsapp_template_status" NOT NULL,
	"body" text NOT NULL,
	"variables" jsonb DEFAULT '[]' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "message_campaigns" ADD COLUMN "template_id" uuid;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "external_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "messages_org_external_uidx" ON "messages" ("organization_id","external_id") WHERE "external_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_connections_token_uidx" ON "whatsapp_connections" ("webhook_token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_templates_org_name_lang_uidx" ON "whatsapp_templates" ("organization_id","name","language");--> statement-breakpoint
ALTER TABLE "message_campaigns" ADD CONSTRAINT "message_campaigns_template_id_whatsapp_templates_id_fkey" FOREIGN KEY ("template_id") REFERENCES "whatsapp_templates"("id") ON DELETE SET NULL;