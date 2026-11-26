import { z } from "zod";
import { migrateDatabase } from "./migrate-database";

const envSchema = z.object({
	DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
	MIGRATIONS_FOLDER: z.string().optional(),
	MIGRATION_LOCK_TIMEOUT_MS: z.coerce
		.number()
		.int()
		.positive()
		.default(300_000),
});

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
	log("info", "migration started");
	await migrateDatabase({
		databaseUrl: env.DATABASE_URL,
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
		durationMs: Math.round(performance.now() - started),
	});
	process.exit(1);
}
