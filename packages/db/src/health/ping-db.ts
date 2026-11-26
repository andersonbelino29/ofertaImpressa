import { sql } from "drizzle-orm";

import type { Database } from "../client/database";

export async function pingDb(db: Database): Promise<void> {
	await db.execute(sql`select 1`);
}
