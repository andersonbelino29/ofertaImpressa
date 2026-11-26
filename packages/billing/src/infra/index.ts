import type { Database } from "@offer-hub/db";
import { systemClock } from "@offer-hub/kernel";
import type { BillingDeps } from "../module";
import { createUnitOfWork } from "./unit-of-work";

export function createBillingInfra(options: {
	db: Database;
}): Pick<BillingDeps, "uow" | "clock"> {
	return { uow: createUnitOfWork(options.db), clock: systemClock };
}

export { createSubscriptionRepository } from "./repositories/subscription.repository";
export { createRepositories, createUnitOfWork, UOW_SPAN } from "./unit-of-work";
