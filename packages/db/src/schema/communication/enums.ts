import { pgEnum } from "drizzle-orm/pg-core";

export const messageCampaignStatusEnum = pgEnum("message_campaign_status", [
	"draft",
	"scheduled",
	"sent",
	"canceled",
]);

export const messageDirectionEnum = pgEnum("message_direction", [
	"outbound",
	"inbound",
]);

export const messageKindEnum = pgEnum("message_kind", [
	"manual",
	"welcome",
	"campaign",
]);

export const messageStatusEnum = pgEnum("message_status", [
	"queued",
	"sent",
	"delivered",
	"read",
	"failed",
	"received",
]);

export const whatsappConnectionModeEnum = pgEnum("whatsapp_connection_mode", [
	"normal",
	"coexistence",
]);

export const whatsappConnectionStatusEnum = pgEnum(
	"whatsapp_connection_status",
	["pending", "connected", "disconnected", "error"],
);

export const whatsappTemplateStatusEnum = pgEnum("whatsapp_template_status", [
	"pending",
	"approved",
	"rejected",
	"paused",
	"disabled",
]);

export const whatsappTemplateCategoryEnum = pgEnum(
	"whatsapp_template_category",
	["marketing", "utility"],
);
