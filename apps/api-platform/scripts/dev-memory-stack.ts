#!/usr/bin/env bun
/**
 * The whole backend without Docker: api-auth (:3002) and api-platform (:3000)
 * in one process, on PGlite stored in `.local/pglite` and in-memory sessions.
 * Data survives restarts; sessions don't (sign in again). Use `bun run infra:up`
 * + `bun run dev` for the real stack (Postgres, Redis, telemetry).
 *
 *   bun run dev:memory          # then, in another terminal: bun run dev:platform
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createTextModel } from "@offer-hub/ai";
import {
	AUTH_BASE_PATH,
	accountRoutes,
	createAuth,
	createMemoryStorage,
} from "@offer-hub/auth";
import { createLocalDb } from "@offer-hub/db/testing";
import { createGeo, GeoService } from "@offer-hub/geo";
import { createApi } from "@offer-hub/http";
import { createLocalFileStorage } from "@offer-hub/storage";
import { createEvlogEventPublisher } from "@offer-hub/telemetry";
import { createAreas } from "../src/areas";
import { parseCorsOrigins } from "../src/cors-origins";
import { createPlatformApi } from "../src/create-platform-api";

const root = join(import.meta.dir, "..", "..", "..");
const dataDir = join(root, ".local", "pglite");
mkdirSync(dataDir, { recursive: true });

const env = {
	BETTER_AUTH_URL: "http://localhost:3002",
	BETTER_AUTH_SECRET:
		process.env.BETTER_AUTH_SECRET ?? "local-dev-secret-local-dev-secret-0123",
	CORS_ORIGIN:
		process.env.CORS_ORIGIN ??
		"http://localhost:3001,http://localhost:3003,http://localhost:5173",
	GEMINI_API_KEY: process.env.GEMINI_API_KEY,
	GEMINI_MODEL: process.env.GEMINI_MODEL,
	TRIAL_DAYS: Number(process.env.TRIAL_DAYS ?? 30),
	DAPI_API_KEY: process.env.DAPI_API_KEY,
	DAPI_BASE_URL: process.env.DAPI_BASE_URL,
	DAPI_PUBLISHABLE_KEY: process.env.DAPI_PUBLISHABLE_KEY,
	PUBLIC_WEBHOOK_BASE_URL:
		process.env.PUBLIC_WEBHOOK_BASE_URL ?? "http://localhost:3000",
	ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? "ops@localhost",
	ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? "local-ops-password",
	ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
};

const db = await createLocalDb(dataDir);
const auth = createAuth(env, { db, secondaryStorage: createMemoryStorage() });
const textModel = createTextModel(env);
const checks = [{ name: "db", check: async () => {} }];

// same routes as apps/api-auth (Better Auth + /v1/me, members, API keys), without its docs
const authApi = createApi({
	name: "platform-auth",
	version: "dev",
	environment: "development",
	cors: { origin: parseCorsOrigins(env.CORS_ORIGIN) },
	checks,
})
	.all(`${AUTH_BASE_PATH}/*`, ({ request }) => auth.handler(request), {
		parse: "none",
	})
	.use(accountRoutes({ auth, db }));

const platformApi = await createPlatformApi({
	auth,
	areas: createAreas({
		db,
		events: createEvlogEventPublisher(),
		model: textModel,
		trialDays: env.TRIAL_DAYS,
		secret: env.BETTER_AUTH_SECRET,
		whatsapp: {
			apiKey: env.DAPI_API_KEY,
			dapiBaseUrl: env.DAPI_BASE_URL,
			publishableKey: env.DAPI_PUBLISHABLE_KEY,
			webhookBaseUrl: env.PUBLIC_WEBHOOK_BASE_URL,
		},
	}),
	geo: new GeoService(createGeo()),
	storage: createLocalFileStorage(join(root, ".local", "storage")),
	ai: textModel,
	checks,
	db,
	ops: {
		email: env.ADMIN_EMAIL ?? "ops@localhost",
		password: env.ADMIN_PASSWORD ?? "local-ops-password",
		sessionSecret: env.ADMIN_SESSION_SECRET || env.BETTER_AUTH_SECRET,
	},
	config: {
		serviceName: "platform-api",
		version: "dev",
		environment: "development",
		corsOrigin: parseCorsOrigins(env.CORS_ORIGIN),
		publicUrl: "http://localhost:3000",
	},
});

authApi.listen(3002);
platformApi.listen(3000);
console.log(
	`OfertaHub backend without Docker: api-auth http://localhost:3002 · api-platform http://localhost:3000 (data in ${dataDir})`,
);
