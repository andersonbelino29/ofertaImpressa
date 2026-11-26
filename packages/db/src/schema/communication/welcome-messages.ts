import {
	pgTable,
	primaryKey,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";

/** Welcome text of a store, with `[NOME]` and `[LOJA]` placeholders. */
export const welcomeMessages = pgTable(
	"welcome_messages",
	{
		organizationId: uuid("organization_id").notNull(),
		storeId: uuid("store_id").notNull(),
		body: text("body").notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [primaryKey({ columns: [table.organizationId, table.storeId] })],
);
