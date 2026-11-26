import { randomUUIDv7 } from "bun";
import { sql } from "drizzle-orm";
import {
	boolean,
	index,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { contactSourceEnum, contactStatusEnum } from "./enums";

/** A person who wants to receive the store's offers (Contato). */
export const contacts = pgTable(
	"contacts",
	{
		id: uuid("id")
			.primaryKey()
			.$defaultFn(() => randomUUIDv7()),
		organizationId: uuid("organization_id").notNull(),
		/** store-network store id: stored, never joined. */
		storeId: uuid("store_id").notNull(),
		name: text("name").notNull(),
		/** DDD + 9 + number, digits only. */
		whatsapp: varchar("whatsapp", { length: 11 }).notNull(),
		consent: boolean("consent").notNull().default(false),
		consentAt: timestamp("consent_at", { withTimezone: true }),
		source: contactSourceEnum("source").notNull(),
		status: contactStatusEnum("status").notNull().default("active"),
		tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
		notes: text("notes"),
		lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
		deletedAt: timestamp("deleted_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		uniqueIndex("contacts_org_store_whatsapp_uidx")
			.on(table.organizationId, table.storeId, table.whatsapp)
			.where(sql`${table.deletedAt} is null`),
		index("contacts_org_created_idx").on(table.organizationId, table.createdAt),
		index("contacts_org_store_status_idx").on(
			table.organizationId,
			table.storeId,
			table.status,
		),
	],
);
