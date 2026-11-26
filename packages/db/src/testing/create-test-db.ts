import { PGlite } from "@electric-sql/pglite";
import {
	generateDrizzleJson,
	generateMigration,
} from "drizzle-kit/api-postgres";
import { drizzle } from "drizzle-orm/pglite";

import type { Database } from "../client/database";
import * as fullSchema from "../schema";
import { relations } from "../schema/relations";

export type TestDatabase = Database & {
	exec(statement: string): Promise<void>;
	close(): Promise<void>;
};

export async function createTestDb(
	schema: Record<string, unknown> = fullSchema,
): Promise<TestDatabase> {
	const client = new PGlite();
	const db = drizzle({ client, relations });

	const empty = await generateDrizzleJson({});
	const target = await generateDrizzleJson(schema);
	for (const statement of await generateMigration(empty, target)) {
		await client.exec(statement);
	}

	return Object.assign(db as unknown as Database, {
		async exec(statement: string) {
			await client.exec(statement);
		},
		close: () => client.close(),
	});
}

/**
 * A Postgres on disk without Docker (PGlite in `dataDir`), with the versioned
 * migrations applied. For `bun run dev:memory`; production uses `createDb`.
 */
export async function createLocalDb(dataDir: string): Promise<TestDatabase> {
	const { migrate } = await import("drizzle-orm/pglite/migrator");
	const { DEFAULT_MIGRATIONS_FOLDER } = await import(
		"../migrate/migrations-folder"
	);
	const client = new PGlite(dataDir);
	const db = drizzle({ client, relations });
	await migrate(db, { migrationsFolder: DEFAULT_MIGRATIONS_FOLDER });
	return Object.assign(db as unknown as Database, {
		async exec(statement: string) {
			await client.exec(statement);
		},
		close: () => client.close(),
	});
}
