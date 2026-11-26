import type { Database } from "@offer-hub/db";
import { systemClock } from "@offer-hub/kernel";
import type { CommunicationDeps } from "../module";
import { createSimulatedMessageChannel } from "./simulated-channel";
import { createUnitOfWork } from "./unit-of-work";

export function createCommunicationInfra(options: {
	db: Database;
}): Pick<CommunicationDeps, "uow" | "clock" | "channel"> {
	return {
		uow: createUnitOfWork(options.db),
		clock: systemClock,
		channel: createSimulatedMessageChannel(),
	};
}

export { createSimulatedMessageChannel } from "./simulated-channel";
export { createRepositories, createUnitOfWork, UOW_SPAN } from "./unit-of-work";
