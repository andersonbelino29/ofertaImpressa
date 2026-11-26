import type { PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { PgAsyncDatabase } from "drizzle-orm/pg-core/async";

import type { relations } from "../schema/relations";

export type Database = PgAsyncDatabase<PgQueryResultHKT, typeof relations>;
