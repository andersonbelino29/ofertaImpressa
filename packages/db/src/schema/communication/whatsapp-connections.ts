import {
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import {
	whatsappConnectionModeEnum,
	whatsappConnectionStatusEnum,
} from "./enums";

/**
 * The organization's WhatsApp number connected through D-API (official Cloud
 * API): one per organization. `webhookTokenHash` is the SHA-256 of the secret
 * in the webhook URL; the Meta access token is never stored.
 */
export const whatsappConnections = pgTable(
	"whatsapp_connections",
	{
		organizationId: uuid("organization_id").primaryKey(),
		mode: whatsappConnectionModeEnum("mode").notNull(),
		status: whatsappConnectionStatusEnum("status").notNull().default("pending"),
		/** D-API connection id (the `sessionId` of every send); null until connected. */
		connectionId: text("connection_id"),
		phoneNumber: text("phone_number"),
		webhookTokenHash: text("webhook_token_hash").notNull(),
		connectedAt: timestamp("connected_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		uniqueIndex("whatsapp_connections_token_uidx").on(table.webhookTokenHash),
	],
);
