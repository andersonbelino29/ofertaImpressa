import { randomUUIDv7 } from "bun";
import { sql } from "drizzle-orm";
import {
	boolean,
	date,
	index,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { promotionApprovalEnum, promotionSourceEnum } from "./enums";

/** A published offer (Promoção) of one store, with its vigência. */
export const promotions = pgTable(
	"promotions",
	{
		id: uuid("id")
			.primaryKey()
			.$defaultFn(() => randomUUIDv7()),
		organizationId: uuid("organization_id").notNull(),
		/** store-network store id: stored, never joined. */
		storeId: uuid("store_id").notNull(),
		/** Same for the copies published together in several stores. */
		groupId: uuid("group_id").notNull(),
		name: text("name").notNull(),
		startsOn: date("starts_on").notNull(),
		endsOn: date("ends_on").notNull(),
		enabled: boolean("enabled").notNull().default(true),
		disabledAt: timestamp("disabled_at", { withTimezone: true }),
		source: promotionSourceEnum("source").notNull().default("manual"),
		/** Sysmo `codigoPromocao`; null for manual / spreadsheet / PDF. */
		externalCode: text("external_code"),
		/** ERP sync drafts start pending; everything else is approved. */
		approval: promotionApprovalEnum("approval").notNull().default("approved"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		index("promotions_org_store_ends_idx").on(
			table.organizationId,
			table.storeId,
			table.endsOn,
		),
		index("promotions_org_group_idx").on(table.organizationId, table.groupId),
		uniqueIndex("promotions_org_store_external_uidx")
			.on(table.organizationId, table.storeId, table.externalCode)
			.where(sql`${table.externalCode} is not null`),
	],
);
