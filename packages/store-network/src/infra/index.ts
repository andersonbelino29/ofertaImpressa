import type { Database } from "@offer-hub/db";
import { systemClock } from "@offer-hub/kernel";
import type { StoreNetworkDeps } from "../module";
import { createUnitOfWork } from "./unit-of-work";

export function createStoreNetworkInfra(options: {
	db: Database;
}): Pick<StoreNetworkDeps, "uow" | "clock"> {
	return { uow: createUnitOfWork(options.db), clock: systemClock };
}

export { createRepositories, createUnitOfWork, UOW_SPAN } from "./unit-of-work";
