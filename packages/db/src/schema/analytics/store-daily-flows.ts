import { sql } from "drizzle-orm";
import {
	check,
	date,
	integer,
	pgTable,
	primaryKey,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";

/** Fluxo da loja: fiscal coupons of a store on a day. Saving replaces the value. */
export const storeDailyFlows = pgTable(
	"store_daily_flows",
	{
		organizationId: uuid("organization_id").notNull(),
		storeId: uuid("store_id").notNull(),
		day: date("day").notNull(),
		coupons: integer("coupons").notNull(),
		/** Better Auth user id of the last change: stored, never joined. */
		updatedBy: uuid("updated_by"),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		primaryKey({ columns: [table.organizationId, table.storeId, table.day] }),
		check("store_daily_flows_coupons_check", sql`${table.coupons} >= 0`),
	],
);
