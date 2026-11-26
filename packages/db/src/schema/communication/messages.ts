import { randomUUIDv7 } from "bun";
import {
	boolean,
	index,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import {
	messageDirectionEnum,
	messageKindEnum,
	messageStatusEnum,
} from "./enums";
import { messageCampaigns } from "./message-campaigns";

/** One message of a contact's conversation. */
export const messages = pgTable(
	"messages",
	{
		id: uuid("id")
			.primaryKey()
			.$defaultFn(() => randomUUIDv7()),
		organizationId: uuid("organization_id").notNull(),
		/** crm contact id: stored, never joined. */
		contactId: uuid("contact_id").notNull(),
		storeId: uuid("store_id").notNull(),
		direction: messageDirectionEnum("direction").notNull(),
		kind: messageKindEnum("kind").notNull(),
		campaignId: uuid("campaign_id").references(() => messageCampaigns.id, {
			onDelete: "set null",
		}),
		body: text("body").notNull(),
		status: messageStatusEnum("status").notNull(),
		aiGenerated: boolean("ai_generated").notNull().default(false),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		index("messages_org_contact_created_idx").on(
			table.organizationId,
			table.contactId,
			table.createdAt,
		),
		index("messages_campaign_idx").on(table.campaignId),
	],
);
