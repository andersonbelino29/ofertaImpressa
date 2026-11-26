import { randomUUIDv7 } from "bun";
import { sql } from "drizzle-orm";
import {
	index,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { contacts } from "./contacts";

/** A send list (Lista de envio): a contact can be in many. */
export const contactLists = pgTable(
	"contact_lists",
	{
		id: uuid("id")
			.primaryKey()
			.$defaultFn(() => randomUUIDv7()),
		organizationId: uuid("organization_id").notNull(),
		name: text("name").notNull(),
		description: text("description"),
		archivedAt: timestamp("archived_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		uniqueIndex("contact_lists_org_name_uidx")
			.on(table.organizationId, sql`lower(${table.name})`)
			.where(sql`${table.archivedAt} is null`),
	],
);

export const contactListMembers = pgTable(
	"contact_list_members",
	{
		listId: uuid("list_id")
			.notNull()
			.references(() => contactLists.id, { onDelete: "cascade" }),
		contactId: uuid("contact_id")
			.notNull()
			.references(() => contacts.id, { onDelete: "cascade" }),
		organizationId: uuid("organization_id").notNull(),
		addedAt: timestamp("added_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		primaryKey({ columns: [table.listId, table.contactId] }),
		index("contact_list_members_contact_idx").on(table.contactId),
	],
);
