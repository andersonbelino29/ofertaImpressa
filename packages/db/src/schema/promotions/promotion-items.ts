import { randomUUIDv7 } from "bun";
import {
	bigint,
	index,
	integer,
	pgTable,
	text,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { promotionCategoryEnum } from "./enums";
import { promotions } from "./promotions";

/** A product line of a promotion: what is printed on the receipt. */
export const promotionItems = pgTable(
	"promotion_items",
	{
		id: uuid("id")
			.primaryKey()
			.$defaultFn(() => randomUUIDv7()),
		organizationId: uuid("organization_id").notNull(),
		promotionId: uuid("promotion_id")
			.notNull()
			.references(() => promotions.id, { onDelete: "cascade" }),
		position: integer("position").notNull(),
		sku: text("sku"),
		/** As it came from the ERP or the spreadsheet. */
		originalDescription: text("original_description"),
		/** Customer-facing text (Descrição OfertaHub). */
		description: text("description").notNull(),
		category: promotionCategoryEnum("category").notNull().default("outros"),
		priceCents: bigint("price_cents", { mode: "number" }).notNull(),
		unit: varchar("unit", { length: 10 }).notNull().default("UN"),
	},
	(table) => [
		index("promotion_items_promotion_idx").on(
			table.promotionId,
			table.position,
		),
	],
);
