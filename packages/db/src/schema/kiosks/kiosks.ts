import { randomUUIDv7 } from "bun";
import { sql } from "drizzle-orm";
import {
	index,
	numeric,
	pgTable,
	smallint,
	text,
	timestamp,
	uniqueIndex,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import {
	kioskLicensePlanEnum,
	kioskOrientationEnum,
	kioskPaymentMethodEnum,
	kioskStatusEnum,
} from "./enums";

/** A Totem: the device in a store that prints the day's offers. */
export const kiosks = pgTable(
	"kiosks",
	{
		id: uuid("id")
			.primaryKey()
			.$defaultFn(() => randomUUIDv7()),
		organizationId: uuid("organization_id").notNull(),
		/** store-network store id: stored, never joined. */
		storeId: uuid("store_id").notNull(),
		name: text("name").notNull(),
		/** License code, 10 uppercase hex chars, generated on activation. */
		code: varchar("code", { length: 10 }),
		status: kioskStatusEnum("status").notNull().default("pending_activation"),
		licensePlan: kioskLicensePlanEnum("license_plan"),
		paymentMethod: kioskPaymentMethodEnum("payment_method"),
		activatedAt: timestamp("activated_at", { withTimezone: true }),
		printerModel: text("printer_model").notNull().default("Epson TM-T20X"),
		screenInches: numeric("screen_inches", {
			precision: 4,
			scale: 1,
			mode: "number",
		})
			.notNull()
			.default(15.6),
		orientation: kioskOrientationEnum("orientation")
			.notNull()
			.default("vertical"),
		/** Thermal paper width in mm: 58 or 80. */
		paperWidth: smallint("paper_width").notNull().default(80),
		lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		uniqueIndex("kiosks_code_uidx")
			.on(table.code)
			.where(sql`${table.code} is not null`),
		index("kiosks_org_store_idx").on(table.organizationId, table.storeId),
		index("kiosks_org_status_idx").on(table.organizationId, table.status),
	],
);
