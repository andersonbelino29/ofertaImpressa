import { createAuth, type SecondaryStorage } from "@offer-hub/auth";
import { createDb, type Database, pingDb } from "@offer-hub/db";
import type { HealthCheck } from "@offer-hub/http";
import {
	createRedis,
	createRedisSecondaryStorage,
	pingRedis,
} from "@offer-hub/redis";

import { ENV } from "./env.server";

export const db: Database = createDb(ENV);
export const redis = createRedis(ENV.REDIS_URL, { connectionName: "api-auth" });
export const secondaryStorage: SecondaryStorage =
	createRedisSecondaryStorage(redis);
export const auth = createAuth(ENV, { db, secondaryStorage });

export const checks: HealthCheck[] = [
	{ name: "db", check: () => pingDb(db) },
	{ name: "redis", check: () => pingRedis(redis) },
];
