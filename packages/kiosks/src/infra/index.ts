import type { Database } from "@offer-hub/db";
import { systemClock } from "@offer-hub/kernel";
import type { KiosksDeps } from "../module";
import { createUnitOfWork } from "./unit-of-work";

/** Postgres repositories + system clock; the app adds the other areas' ports. */
export function createKiosksInfra(options: {
	db: Database;
}): Pick<KiosksDeps, "uow" | "clock"> {
	return { uow: createUnitOfWork(options.db), clock: systemClock };
}

export { createRepositories, createUnitOfWork, UOW_SPAN } from "./unit-of-work";
