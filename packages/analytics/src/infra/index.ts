import type { Database } from "@offer-hub/db";
import { systemClock } from "@offer-hub/kernel";
import type { AnalyticsDeps } from "../module";
import { createUnitOfWork } from "./unit-of-work";

/** Own storage and clock; the other areas' ports are wired in services.ts. */
export function createAnalyticsInfra(options: {
	db: Database;
}): Pick<AnalyticsDeps, "uow" | "clock"> {
	return { uow: createUnitOfWork(options.db), clock: systemClock };
}

export { createStoreFlowRepository } from "./repositories/store-flow.repository";
export { createRepositories, createUnitOfWork, UOW_SPAN } from "./unit-of-work";
