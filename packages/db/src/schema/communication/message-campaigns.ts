import { randomUUIDv7 } from "bun";
import {
	boolean,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import { messageCampaignStatusEnum } from "./enums";
import { whatsappTemplates } from "./whatsapp-templates";

/** Campanha: one message sent to the contacts of a store or list. */
export const messageCampaigns = pgTable(
	"message_campaigns",
	{
		id: uuid("id")
			.primaryKey()
			.$defaultFn(() => randomUUIDv7()),
		organizationId: uuid("organization_id").notNull(),
		name: text("name").notNull(),
		/** null = every store of the organization. */
		storeId: uuid("store_id"),
		/** crm list id: stored, never joined. */
		listId: uuid("list_id"),
		body: text("body").notNull(),
		/** WhatsApp template sent to every recipient (required to send on WhatsApp). */
		templateId: uuid("template_id").references(() => whatsappTemplates.id, {
			onDelete: "set null",
		}),
		status: messageCampaignStatusEnum("status").notNull().default("draft"),
		scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
		sentAt: timestamp("sent_at", { withTimezone: true }),
		recipientsCount: integer("recipients_count").notNull().default(0),
		/** The body was written with AI (copied to every message sent). */
		aiGenerated: boolean("ai_generated").notNull().default(false),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		index("message_campaigns_org_created_idx").on(
			table.organizationId,
			table.createdAt,
		),
		index("message_campaigns_status_scheduled_idx").on(
			table.status,
			table.scheduledAt,
		),
	],
);
