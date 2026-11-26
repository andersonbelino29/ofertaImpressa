import { randomUUIDv7 } from "bun";
import {
	char,
	pgTable,
	text,
	timestamp,
	unique,
	uuid,
} from "drizzle-orm/pg-core";
import { kioskLayoutStyleEnum } from "./enums";
import { kiosks } from "./kiosks";

/**
 * Visual identity of the Totem screen. `kioskId = null` is the store default;
 * a row with a kiosk overrides it for that device.
 */
export const kioskLayouts = pgTable(
	"kiosk_layouts",
	{
		id: uuid("id")
			.primaryKey()
			.$defaultFn(() => randomUUIDv7()),
		organizationId: uuid("organization_id").notNull(),
		storeId: uuid("store_id").notNull(),
		kioskId: uuid("kiosk_id").references(() => kiosks.id, {
			onDelete: "cascade",
		}),
		style: kioskLayoutStyleEnum("style").notNull().default("classic"),
		title: text("title").notNull(),
		message: text("message").notNull(),
		buttonLabel: text("button_label").notNull(),
		primaryColor: char("primary_color", { length: 7 }).notNull(),
		secondaryColor: char("secondary_color", { length: 7 }).notNull(),
		logoUrl: text("logo_url"),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		unique("kiosk_layouts_org_store_kiosk_uidx")
			.on(table.organizationId, table.storeId, table.kioskId)
			.nullsNotDistinct(),
	],
);
