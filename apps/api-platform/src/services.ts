import { createTextModel } from "@offer-hub/ai";
import {
	createAuth,
	evlogAuditSink,
	type SecondaryStorage,
} from "@offer-hub/auth";
import { createDb, type Database, pingDb } from "@offer-hub/db";
import { createGeo, GeoService } from "@offer-hub/geo";
import type { HealthCheck } from "@offer-hub/http";
import {
	createRedis,
	createRedisSecondaryStorage,
	pingRedis,
} from "@offer-hub/redis";
import { createLocalFileStorage } from "@offer-hub/storage";
import { auditEvents, createEvlogEventPublisher } from "@offer-hub/telemetry";
import { createAreas } from "./areas";
import { ENV } from "./env.server";

export const db: Database = createDb(ENV);
export const redis = createRedis(ENV.REDIS_URL, {
	connectionName: "api-platform",
});
export const secondaryStorage: SecondaryStorage =
	createRedisSecondaryStorage(redis);
export const auth = createAuth(ENV, { db, secondaryStorage });

export const events = auditEvents(createEvlogEventPublisher(), {
	audit: evlogAuditSink,
});

/** Gemini when GEMINI_API_KEY is set; otherwise "IA não configurada". */
export const textModel = createTextModel(ENV);
export const storage = createLocalFileStorage(ENV.STORAGE_DIR);
export const geo = new GeoService(createGeo());

export const areas = createAreas({
	db,
	events,
	model: textModel,
	trialDays: ENV.TRIAL_DAYS,
	secret: ENV.BETTER_AUTH_SECRET,
});

export const checks: HealthCheck[] = [
	{ name: "db", check: () => pingDb(db) },
	{ name: "redis", check: () => pingRedis(redis) },
];
