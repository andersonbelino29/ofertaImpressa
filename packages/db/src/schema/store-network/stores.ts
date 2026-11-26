import { randomUUIDv7 } from "bun";
import { sql } from "drizzle-orm";
import {
	char,
	index,
	jsonb,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { companies } from "./companies";
import { storeStatusEnum } from "./enums";

/** One day of the store's reference schedule. Monday = 0 … Sunday = 6. */
export type OpeningHoursDay = {
	weekday: number;
	open: boolean;
	/** `HH:MM` */
	from: string;
	/** `HH:MM` */
	to: string;
};

export const DEFAULT_OPENING_HOURS: OpeningHoursDay[] = [
	0, 1, 2, 3, 4, 5, 6,
].map((weekday) => ({ weekday, open: true, from: "08:00", to: "20:00" }));

/** A store (Loja): where the Totens are and where offers are published. */
export const stores = pgTable(
	"stores",
	{
		id: uuid("id")
			.primaryKey()
			.$defaultFn(() => randomUUIDv7()),
		organizationId: uuid("organization_id").notNull(),
		companyId: uuid("company_id")
			.notNull()
			.references(() => companies.id),
		/** Nome fantasia — shown everywhere. */
		name: text("name").notNull(),
		legalName: text("legal_name").notNull(),
		slug: text("slug").notNull(),
		/** 14 characters, no mask; optional. */
		cnpj: varchar("cnpj", { length: 14 }),
		phone: varchar("phone", { length: 11 }),
		whatsapp: varchar("whatsapp", { length: 11 }),
		zipCode: varchar("zip_code", { length: 8 }),
		street: text("street"),
		number: text("number"),
		complement: text("complement"),
		neighborhood: text("neighborhood"),
		city: text("city"),
		state: char("state", { length: 2 }),
		logoUrl: text("logo_url"),
		/** `#RRGGBB` */
		primaryColor: char("primary_color", { length: 7 })
			.notNull()
			.default("#078738"),
		secondaryColor: char("secondary_color", { length: 7 })
			.notNull()
			.default("#0bb34b"),
		openingHours: jsonb("opening_hours")
			.$type<OpeningHoursDay[]>()
			.notNull()
			.default(DEFAULT_OPENING_HOURS),
		timezone: text("timezone").notNull().default("America/Sao_Paulo"),
		status: storeStatusEnum("status").notNull().default("active"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		uniqueIndex("stores_org_slug_uidx").on(table.organizationId, table.slug),
		uniqueIndex("stores_org_cnpj_uidx")
			.on(table.organizationId, table.cnpj)
			.where(sql`${table.cnpj} is not null`),
		index("stores_org_status_idx").on(table.organizationId, table.status),
		index("stores_org_company_idx").on(table.organizationId, table.companyId),
	],
);
