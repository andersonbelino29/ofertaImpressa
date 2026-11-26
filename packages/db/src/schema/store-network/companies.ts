import { randomUUIDv7 } from "bun";
import {
	char,
	index,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { companyStatusEnum } from "./enums";

/** Legal entity (Empresa) of the retailer: razão social, CNPJ and contacts. */
export const companies = pgTable(
	"companies",
	{
		id: uuid("id")
			.primaryKey()
			.$defaultFn(() => randomUUIDv7()),
		organizationId: uuid("organization_id").notNull(),
		legalName: text("legal_name").notNull(),
		tradeName: text("trade_name").notNull(),
		/** 14 characters, no mask (numeric or alphanumeric CNPJ). */
		cnpj: varchar("cnpj", { length: 14 }).notNull(),
		email: text("email").notNull(),
		/** DDD + number, digits only. */
		whatsapp: varchar("whatsapp", { length: 11 }).notNull(),
		phone: varchar("phone", { length: 11 }),
		/** 8 digits, no mask. */
		zipCode: varchar("zip_code", { length: 8 }),
		street: text("street"),
		number: text("number"),
		complement: text("complement"),
		neighborhood: text("neighborhood"),
		city: text("city"),
		state: char("state", { length: 2 }),
		status: companyStatusEnum("status").notNull().default("active"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		uniqueIndex("companies_org_cnpj_uidx").on(table.organizationId, table.cnpj),
		index("companies_org_status_idx").on(table.organizationId, table.status),
	],
);
