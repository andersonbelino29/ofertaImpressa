import { z } from "zod";
import { migrateDatabase } from "./migrate-database";

const envSchema = z.object({
	DATABASE_URL: z.string().optional(),
	POSTGRES_HOST: z.string().default("postgres"),
	POSTGRES_PORT: z.string().default("5432"),
	POSTGRES_USER: z.string().default("postgres"),
	POSTGRES_PASSWORD: z.string().optional(),
	POSTGRES_DB: z.string().default("postgres"),
	MIGRATIONS_FOLDER: z.string().optional(),
	MIGRATION_LOCK_TIMEOUT_MS: z.coerce
		.number()
		.int()
		.positive()
		.default(300_000),
});

function resolveDatabaseUrl(env: z.infer<typeof envSchema>): string {
	const fromUrl = env.DATABASE_URL?.trim();
	if (fromUrl) return fromUrl;
	if (!env.POSTGRES_PASSWORD) {
		throw new Error(
			"DATABASE_URL or POSTGRES_PASSWORD is required for the migrator",
		);
	}
	const user = encodeURIComponent(env.POSTGRES_USER);
	const password = encodeURIComponent(env.POSTGRES_PASSWORD);
	const db = encodeURIComponent(env.POSTGRES_DB);
	return `postgresql://${user}:${password}@${env.POSTGRES_HOST}:${env.POSTGRES_PORT}/${db}`;
}

const log = (level: "info" | "error", message: string, fields = {}) =>
	console[level](
		JSON.stringify({
			level,
			service: "ofertahub-migrator",
			message,
			timestamp: new Date().toISOString(),
			...fields,
		}),
	);

const started = performance.now();
try {
	const env = envSchema.parse(process.env);
	const databaseUrl = resolveDatabaseUrl(env);
	log("info", "migration started", {
		host: env.POSTGRES_HOST,
		database: env.POSTGRES_DB,
		migrationsFolder: env.MIGRATIONS_FOLDER ?? "(default)",
	});
	await migrateDatabase({
		databaseUrl,
		migrationsFolder: env.MIGRATIONS_FOLDER,
		lock: {
			timeoutMs: env.MIGRATION_LOCK_TIMEOUT_MS,
			onWait: (elapsedMs) =>
				log("info", "waiting for migration lock", { elapsedMs }),
		},
	});
	log("info", "migration finished", {
		durationMs: Math.round(performance.now() - started),
	});
	process.exit(0);
} catch (error) {
	log("error", "migration failed", {
		error:
			error instanceof z.ZodError
				? z.prettifyError(error)
				: error instanceof Error
					? error.message
					: String(error),
		hint: "If auth failed after changing POSTGRES_PASSWORD, the existing postgres volume still has the old password — reuse it or wipe volume postgres_data.",
		durationMs: Math.round(performance.now() - started),
	});
	process.exit(1);
}
