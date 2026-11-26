import {
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { kiosks } from "./kiosks";

/** Temporary code (10 min) the admin gives to a device. Only its SHA-256 is kept. */
export const kioskPairingCodes = pgTable(
	"kiosk_pairing_codes",
	{
		kioskId: uuid("kiosk_id")
			.primaryKey()
			.references(() => kiosks.id, { onDelete: "cascade" }),
		organizationId: uuid("organization_id").notNull(),
		codeHash: text("code_hash").notNull(),
		expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
		usedAt: timestamp("used_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [uniqueIndex("kiosk_pairing_codes_hash_uidx").on(table.codeHash)],
);

/** The physical device linked to a kiosk (one per kiosk). Only `sha256(secret)` is kept. */
export const kioskInstallations = pgTable(
	"kiosk_installations",
	{
		kioskId: uuid("kiosk_id")
			.primaryKey()
			.references(() => kiosks.id, { onDelete: "cascade" }),
		organizationId: uuid("organization_id").notNull(),
		installationId: uuid("installation_id").notNull(),
		secretHash: text("secret_hash").notNull(),
		appVersion: text("app_version"),
		activatedAt: timestamp("activated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
	},
	(table) => [
		uniqueIndex("kiosk_installations_installation_uidx").on(
			table.installationId,
		),
	],
);
