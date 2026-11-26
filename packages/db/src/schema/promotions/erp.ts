import {
	boolean,
	index,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";

/** OfertaHub store ↔ ERP company code ("empresa" in Sysmo). */
export type ErpStoreCodeRow = { storeId: string; code: string };

/**
 * The organization's ERP connection (Sysmo HubIntegrações): one per
 * organization. The password is stored encrypted (AES-GCM).
 */
export const erpConnections = pgTable("erp_connections", {
	organizationId: uuid("organization_id").primaryKey(),
	/** `sysmo` (the only provider today). */
	provider: text("provider").notNull().default("sysmo"),
	baseUrl: text("base_url").notNull(),
	username: text("username").notNull(),
	passwordCipher: text("password_cipher").notNull(),
	/** Sent as `partner_key` on every call. */
	partnerKey: text("partner_key").notNull(),
	enabled: boolean("enabled").notNull().default(true),
	storeCodes: jsonb("store_codes")
		.$type<ErpStoreCodeRow[]>()
		.notNull()
		.default([]),
	/** When set, the worker syncs this organization before the next 30-minute tick. */
	syncRequestedAt: timestamp("sync_requested_at", { withTimezone: true }),
	createdAt: timestamp("created_at", { withTimezone: true })
		.notNull()
		.defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true })
		.notNull()
		.defaultNow(),
});

/** Product data read from the ERP, kept so the next import is faster. */
export const erpProducts = pgTable(
	"erp_products",
	{
		organizationId: uuid("organization_id").notNull(),
		/** ERP product code. */
		code: text("code").notNull(),
		description: text("description").notNull(),
		unit: text("unit").notNull(),
		/** Department name ("estrutura mercadológica"), when known. */
		department: text("department"),
		gtin: text("gtin"),
		fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.organizationId, table.code] }),
		index("erp_products_org_fetched_idx").on(
			table.organizationId,
			table.fetchedAt,
		),
	],
);
