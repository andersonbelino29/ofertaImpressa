import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import {
	generateDrizzleJson,
	generateMigration,
} from "drizzle-kit/api-postgres";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "../schema";
import { withAdvisoryLock } from "./advisory-lock";
import { DEFAULT_MIGRATIONS_FOLDER } from "./migrations-folder";

const tables = async (client: PGlite) =>
	(
		await client.query<{ tablename: string }>(
			"select tablename from pg_tables where schemaname = 'public' order by 1",
		)
	).rows.map((r) => r.tablename);

describe("versioned migrations", () => {
	it("apply cleanly to an empty database, and re-running is a no-op", async () => {
		const client = new PGlite();
		const db = drizzle({ client });
		await migrate(db, { migrationsFolder: DEFAULT_MIGRATIONS_FOLDER });
		expect(await tables(client)).toEqual([
			"accounts",
			"api_keys",
			"companies",
			"contact_list_members",
			"contact_lists",
			"contacts",
			"erp_connections",
			"erp_products",
			"invitations",
			"kiosk_installations",
			"kiosk_journeys",
			"kiosk_layouts",
			"kiosk_pairing_codes",
			"kiosks",
			"members",
			"message_campaigns",
			"messages",
			"organizations",
			"promotion_items",
			"promotions",
			"sessions",
			"store_daily_flows",
			"stores",
			"subscriptions",
			"users",
			"welcome_messages",
			"whatsapp_connections",
			"whatsapp_templates",
		]);
		await migrate(db, { migrationsFolder: DEFAULT_MIGRATIONS_FOLDER });
		expect((await tables(client)).length).toBe(28);
		await client.close();
	});

	it("are in sync with the Drizzle schema (run `db:generate` if this fails)", async () => {
		const latest = readdirSync(DEFAULT_MIGRATIONS_FOLDER, {
			withFileTypes: true,
		})
			.filter((entry) => entry.isDirectory())
			.map((entry) => entry.name)
			.sort()
			.at(-1);
		expect(latest).toBeDefined();
		const snapshot = JSON.parse(
			readFileSync(
				join(DEFAULT_MIGRATIONS_FOLDER, latest ?? "", "snapshot.json"),
				"utf8",
			),
		);
		const pending = await generateMigration(
			snapshot,
			await generateDrizzleJson(schema),
		);
		expect(pending).toEqual([]);
	});
});

describe("withAdvisoryLock", () => {
	it("runs the callback holding the lock and releases it", async () => {
		const client = new PGlite();
		const held = async () =>
			(
				await client.query<{ count: number }>(
					"select count(*)::int as count from pg_locks where locktype = 'advisory'",
				)
			).rows[0]?.count;
		const result = await withAdvisoryLock(client, async () => {
			expect(await held()).toBe(1);
			return "done";
		});
		expect(result).toBe("done");
		expect(await held()).toBe(0);
		await client.close();
	});

	it("gives up after the timeout while another run holds the lock", async () => {
		const busy = { query: async () => ({ rows: [{ locked: false }] }) };
		await expect(
			withAdvisoryLock(busy, async () => "never", {
				timeoutMs: 30,
				retryEveryMs: 10,
			}),
		).rejects.toThrow("waiting for the migration lock");
	});
});
