import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { type AdvisoryLockOptions, withAdvisoryLock } from "./advisory-lock";
import { DEFAULT_MIGRATIONS_FOLDER } from "./migrations-folder";

export type MigrateDatabaseOptions = {
	databaseUrl: string;
	migrationsFolder?: string;
	lock?: AdvisoryLockOptions;
};

export async function migrateDatabase(options: MigrateDatabaseOptions) {
	const client = new Client({
		connectionString: options.databaseUrl,
		application_name: "ofertahub-migrator",
	});
	await client.connect();
	try {
		await withAdvisoryLock(
			client,
			async () => {
				const db = drizzle({ client });
				await migrate(db, {
					migrationsFolder:
						options.migrationsFolder ?? DEFAULT_MIGRATIONS_FOLDER,
				});
			},
			options.lock,
		);
	} finally {
		await client.end();
	}
}
