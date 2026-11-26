import { drizzle } from "drizzle-orm/node-postgres";

import type { DatabaseConfig } from "../config/database-config";
import { relations } from "../schema/relations";

export function createDb(env: DatabaseConfig) {
	return drizzle(env.DATABASE_URL, { relations });
}

export type NodePgDatabase = ReturnType<typeof createDb>;
