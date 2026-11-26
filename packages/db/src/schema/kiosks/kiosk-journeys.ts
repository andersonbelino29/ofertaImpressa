import {
	boolean,
	index,
	jsonb,
	pgTable,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import {
	journeyChoiceEnum,
	journeyOriginEnum,
	journeyPrintStatusEnum,
} from "./enums";

export type JourneyCategory = { name: string; items: number };

/**
 * One tap on the Totem that ends in a print request (an impression), with the
 * customer's answer. The id comes from the device and is the idempotency key.
 */
export const kioskJourneys = pgTable(
	"kiosk_journeys",
	{
		id: uuid("id").primaryKey(),
		organizationId: uuid("organization_id").notNull(),
		storeId: uuid("store_id").notNull(),
		kioskId: uuid("kiosk_id"),
		origin: journeyOriginEnum("origin").notNull(),
		requestedAt: timestamp("requested_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		choice: journeyChoiceEnum("choice"),
		answeredAt: timestamp("answered_at", { withTimezone: true }),
		/** crm contact id: stored, never joined. */
		contactId: uuid("contact_id"),
		newContact: boolean("new_contact").notNull().default(false),
		categories: jsonb("categories")
			.$type<JourneyCategory[]>()
			.notNull()
			.default([]),
		printStatus: journeyPrintStatusEnum("print_status"),
		printStatusAt: timestamp("print_status_at", { withTimezone: true }),
	},
	(table) => [
		index("kiosk_journeys_org_store_time_idx").on(
			table.organizationId,
			table.storeId,
			table.requestedAt,
		),
		index("kiosk_journeys_org_kiosk_time_idx").on(
			table.organizationId,
			table.kioskId,
			table.requestedAt,
		),
	],
);
