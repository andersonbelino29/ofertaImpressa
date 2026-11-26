CREATE TYPE "company_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TYPE "contact_source" AS ENUM('kiosk', 'simulation', 'import', 'manual');--> statement-breakpoint
CREATE TYPE "contact_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TYPE "journey_choice" AS ENUM('yes', 'no', 'registered');--> statement-breakpoint
CREATE TYPE "journey_origin" AS ENUM('station', 'simulation');--> statement-breakpoint
CREATE TYPE "journey_print_status" AS ENUM('submitted', 'failed', 'unknown');--> statement-breakpoint
CREATE TYPE "kiosk_layout_style" AS ENUM('classic', 'minimal', 'contrast');--> statement-breakpoint
CREATE TYPE "kiosk_license_plan" AS ENUM('monthly', 'annual');--> statement-breakpoint
CREATE TYPE "kiosk_orientation" AS ENUM('vertical', 'horizontal');--> statement-breakpoint
CREATE TYPE "kiosk_payment_method" AS ENUM('pix', 'credit_card', 'debit_card');--> statement-breakpoint
CREATE TYPE "kiosk_status" AS ENUM('pending_activation', 'active', 'inactive');--> statement-breakpoint
CREATE TYPE "message_campaign_status" AS ENUM('draft', 'scheduled', 'sent', 'canceled');--> statement-breakpoint
CREATE TYPE "message_direction" AS ENUM('outbound', 'inbound');--> statement-breakpoint
CREATE TYPE "message_kind" AS ENUM('manual', 'welcome', 'campaign');--> statement-breakpoint
CREATE TYPE "message_status" AS ENUM('queued', 'sent', 'delivered', 'read', 'failed', 'received');--> statement-breakpoint
CREATE TYPE "promotion_category" AS ENUM('acougue', 'bebidas', 'hortifruti', 'padaria', 'mercearia', 'limpeza', 'frios_laticinios', 'bombonieri', 'outros');--> statement-breakpoint
CREATE TYPE "promotion_source" AS ENUM('manual', 'spreadsheet', 'erp_report');--> statement-breakpoint
CREATE TYPE "store_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TYPE "subscription_plan" AS ENUM('trial', 'monthly', 'annual');--> statement-breakpoint
CREATE TYPE "subscription_status" AS ENUM('trialing', 'active', 'suspended', 'canceled');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "api_keys" (
	"id" uuid PRIMARY KEY,
	"config_id" text DEFAULT 'default' NOT NULL,
	"name" text,
	"start" text,
	"reference_id" uuid NOT NULL,
	"prefix" text,
	"key" text NOT NULL,
	"refill_interval" integer,
	"refill_amount" integer,
	"last_refill_at" timestamp,
	"enabled" boolean DEFAULT true,
	"rate_limit_enabled" boolean DEFAULT true,
	"rate_limit_time_window" integer DEFAULT 86400000,
	"rate_limit_max" integer DEFAULT 10,
	"request_count" integer DEFAULT 0,
	"remaining" integer,
	"last_request" timestamp,
	"expires_at" timestamp,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL,
	"permissions" text,
	"metadata" text
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"legal_name" text NOT NULL,
	"trade_name" text NOT NULL,
	"cnpj" varchar(14) NOT NULL,
	"email" text NOT NULL,
	"whatsapp" varchar(11) NOT NULL,
	"phone" varchar(11),
	"zip_code" varchar(8),
	"street" text,
	"number" text,
	"complement" text,
	"neighborhood" text,
	"city" text,
	"state" char(2),
	"status" "company_status" DEFAULT 'active'::"company_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_list_members" (
	"list_id" uuid,
	"contact_id" uuid,
	"organization_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contact_list_members_pkey" PRIMARY KEY("list_id","contact_id")
);
--> statement-breakpoint
CREATE TABLE "contact_lists" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contacts" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"name" text NOT NULL,
	"whatsapp" varchar(11) NOT NULL,
	"consent" boolean DEFAULT false NOT NULL,
	"consent_at" timestamp with time zone,
	"source" "contact_source" NOT NULL,
	"status" "contact_status" DEFAULT 'active'::"contact_status" NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"notes" text,
	"last_message_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitations" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"email" text NOT NULL,
	"role" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"inviter_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kiosk_installations" (
	"kiosk_id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"installation_id" uuid NOT NULL,
	"secret_hash" text NOT NULL,
	"app_version" text,
	"activated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "kiosk_journeys" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"kiosk_id" uuid,
	"origin" "journey_origin" NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"choice" "journey_choice",
	"answered_at" timestamp with time zone,
	"contact_id" uuid,
	"new_contact" boolean DEFAULT false NOT NULL,
	"categories" jsonb DEFAULT '[]' NOT NULL,
	"print_status" "journey_print_status",
	"print_status_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "kiosk_layouts" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"kiosk_id" uuid,
	"style" "kiosk_layout_style" DEFAULT 'classic'::"kiosk_layout_style" NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"button_label" text NOT NULL,
	"primary_color" char(7) NOT NULL,
	"secondary_color" char(7) NOT NULL,
	"logo_url" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kiosk_layouts_org_store_kiosk_uidx" UNIQUE NULLS NOT DISTINCT("organization_id","store_id","kiosk_id")
);
--> statement-breakpoint
CREATE TABLE "kiosk_pairing_codes" (
	"kiosk_id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kiosks" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" varchar(10),
	"status" "kiosk_status" DEFAULT 'pending_activation'::"kiosk_status" NOT NULL,
	"license_plan" "kiosk_license_plan",
	"payment_method" "kiosk_payment_method",
	"activated_at" timestamp with time zone,
	"printer_model" text DEFAULT 'Epson TM-T20X' NOT NULL,
	"screen_inches" numeric(4,1) DEFAULT '15.6' NOT NULL,
	"orientation" "kiosk_orientation" DEFAULT 'vertical'::"kiosk_orientation" NOT NULL,
	"paper_width" smallint DEFAULT 80 NOT NULL,
	"last_seen_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "message_campaigns" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"store_id" uuid,
	"list_id" uuid,
	"body" text NOT NULL,
	"status" "message_campaign_status" DEFAULT 'draft'::"message_campaign_status" NOT NULL,
	"scheduled_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"recipients_count" integer DEFAULT 0 NOT NULL,
	"ai_generated" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"direction" "message_direction" NOT NULL,
	"kind" "message_kind" NOT NULL,
	"campaign_id" uuid,
	"body" text NOT NULL,
	"status" "message_status" NOT NULL,
	"ai_generated" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY,
	"name" text NOT NULL,
	"slug" text NOT NULL UNIQUE,
	"logo" text,
	"created_at" timestamp NOT NULL,
	"metadata" text
);
--> statement-breakpoint
CREATE TABLE "promotion_items" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"promotion_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"sku" text,
	"original_description" text,
	"description" text NOT NULL,
	"category" "promotion_category" DEFAULT 'outros'::"promotion_category" NOT NULL,
	"price_cents" bigint NOT NULL,
	"unit" varchar(10) DEFAULT 'UN' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "promotions" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"name" text NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"disabled_at" timestamp with time zone,
	"source" "promotion_source" DEFAULT 'manual'::"promotion_source" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL UNIQUE,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" uuid NOT NULL,
	"active_organization_id" uuid
);
--> statement-breakpoint
CREATE TABLE "store_daily_flows" (
	"organization_id" uuid,
	"store_id" uuid,
	"day" date,
	"coupons" integer NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_daily_flows_pkey" PRIMARY KEY("organization_id","store_id","day"),
	CONSTRAINT "store_daily_flows_coupons_check" CHECK ("coupons" >= 0)
);
--> statement-breakpoint
CREATE TABLE "stores" (
	"id" uuid PRIMARY KEY,
	"organization_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"name" text NOT NULL,
	"legal_name" text NOT NULL,
	"slug" text NOT NULL,
	"cnpj" varchar(14),
	"phone" varchar(11),
	"whatsapp" varchar(11),
	"zip_code" varchar(8),
	"street" text,
	"number" text,
	"complement" text,
	"neighborhood" text,
	"city" text,
	"state" char(2),
	"logo_url" text,
	"primary_color" char(7) DEFAULT '#078738' NOT NULL,
	"secondary_color" char(7) DEFAULT '#0bb34b' NOT NULL,
	"opening_hours" jsonb DEFAULT '[{"weekday":0,"open":true,"from":"08:00","to":"20:00"},{"weekday":1,"open":true,"from":"08:00","to":"20:00"},{"weekday":2,"open":true,"from":"08:00","to":"20:00"},{"weekday":3,"open":true,"from":"08:00","to":"20:00"},{"weekday":4,"open":true,"from":"08:00","to":"20:00"},{"weekday":5,"open":true,"from":"08:00","to":"20:00"},{"weekday":6,"open":true,"from":"08:00","to":"20:00"}]' NOT NULL,
	"timezone" text DEFAULT 'America/Sao_Paulo' NOT NULL,
	"status" "store_status" DEFAULT 'active'::"store_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"organization_id" uuid PRIMARY KEY,
	"plan" "subscription_plan" DEFAULT 'trial'::"subscription_plan" NOT NULL,
	"status" "subscription_status" DEFAULT 'trialing'::"subscription_status" NOT NULL,
	"trial_ends_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "welcome_messages" (
	"organization_id" uuid,
	"store_id" uuid,
	"body" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "welcome_messages_pkey" PRIMARY KEY("organization_id","store_id")
);
--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "accounts" ("user_id");--> statement-breakpoint
CREATE INDEX "apikey_configId_idx" ON "api_keys" ("config_id");--> statement-breakpoint
CREATE INDEX "apikey_referenceId_idx" ON "api_keys" ("reference_id");--> statement-breakpoint
CREATE INDEX "apikey_key_idx" ON "api_keys" ("key");--> statement-breakpoint
CREATE UNIQUE INDEX "companies_org_cnpj_uidx" ON "companies" ("organization_id","cnpj");--> statement-breakpoint
CREATE INDEX "companies_org_status_idx" ON "companies" ("organization_id","status");--> statement-breakpoint
CREATE INDEX "contact_list_members_contact_idx" ON "contact_list_members" ("contact_id");--> statement-breakpoint
CREATE UNIQUE INDEX "contact_lists_org_name_uidx" ON "contact_lists" ("organization_id",lower("name")) WHERE "archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "contacts_org_store_whatsapp_uidx" ON "contacts" ("organization_id","store_id","whatsapp") WHERE "deleted_at" is null;--> statement-breakpoint
CREATE INDEX "contacts_org_created_idx" ON "contacts" ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "contacts_org_store_status_idx" ON "contacts" ("organization_id","store_id","status");--> statement-breakpoint
CREATE INDEX "invitation_organizationId_idx" ON "invitations" ("organization_id");--> statement-breakpoint
CREATE INDEX "invitation_email_idx" ON "invitations" ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "kiosk_installations_installation_uidx" ON "kiosk_installations" ("installation_id");--> statement-breakpoint
CREATE INDEX "kiosk_journeys_org_store_time_idx" ON "kiosk_journeys" ("organization_id","store_id","requested_at");--> statement-breakpoint
CREATE INDEX "kiosk_journeys_org_kiosk_time_idx" ON "kiosk_journeys" ("organization_id","kiosk_id","requested_at");--> statement-breakpoint
CREATE UNIQUE INDEX "kiosk_pairing_codes_hash_uidx" ON "kiosk_pairing_codes" ("code_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "kiosks_code_uidx" ON "kiosks" ("code") WHERE "code" is not null;--> statement-breakpoint
CREATE INDEX "kiosks_org_store_idx" ON "kiosks" ("organization_id","store_id");--> statement-breakpoint
CREATE INDEX "kiosks_org_status_idx" ON "kiosks" ("organization_id","status");--> statement-breakpoint
CREATE INDEX "member_organizationId_idx" ON "members" ("organization_id");--> statement-breakpoint
CREATE INDEX "member_userId_idx" ON "members" ("user_id");--> statement-breakpoint
CREATE INDEX "message_campaigns_org_created_idx" ON "message_campaigns" ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "message_campaigns_status_scheduled_idx" ON "message_campaigns" ("status","scheduled_at");--> statement-breakpoint
CREATE INDEX "messages_org_contact_created_idx" ON "messages" ("organization_id","contact_id","created_at");--> statement-breakpoint
CREATE INDEX "messages_campaign_idx" ON "messages" ("campaign_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organization_slug_uidx" ON "organizations" ("slug");--> statement-breakpoint
CREATE INDEX "promotion_items_promotion_idx" ON "promotion_items" ("promotion_id","position");--> statement-breakpoint
CREATE INDEX "promotions_org_store_ends_idx" ON "promotions" ("organization_id","store_id","ends_on");--> statement-breakpoint
CREATE INDEX "promotions_org_group_idx" ON "promotions" ("organization_id","group_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "sessions" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stores_org_slug_uidx" ON "stores" ("organization_id","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "stores_org_cnpj_uidx" ON "stores" ("organization_id","cnpj") WHERE "cnpj" is not null;--> statement-breakpoint
CREATE INDEX "stores_org_status_idx" ON "stores" ("organization_id","status");--> statement-breakpoint
CREATE INDEX "stores_org_company_idx" ON "stores" ("organization_id","company_id");--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "contact_list_members" ADD CONSTRAINT "contact_list_members_list_id_contact_lists_id_fkey" FOREIGN KEY ("list_id") REFERENCES "contact_lists"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "contact_list_members" ADD CONSTRAINT "contact_list_members_contact_id_contacts_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_inviter_id_users_id_fkey" FOREIGN KEY ("inviter_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "kiosk_installations" ADD CONSTRAINT "kiosk_installations_kiosk_id_kiosks_id_fkey" FOREIGN KEY ("kiosk_id") REFERENCES "kiosks"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "kiosk_layouts" ADD CONSTRAINT "kiosk_layouts_kiosk_id_kiosks_id_fkey" FOREIGN KEY ("kiosk_id") REFERENCES "kiosks"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "kiosk_pairing_codes" ADD CONSTRAINT "kiosk_pairing_codes_kiosk_id_kiosks_id_fkey" FOREIGN KEY ("kiosk_id") REFERENCES "kiosks"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_campaign_id_message_campaigns_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "message_campaigns"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "promotion_items" ADD CONSTRAINT "promotion_items_promotion_id_promotions_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_company_id_companies_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id");