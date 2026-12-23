import type { Database } from "@offer-hub/db";
import { systemClock } from "@offer-hub/kernel";
import type { WhatsappGateway } from "../core/ports";
import type { CommunicationDeps } from "../module";
import { createDApiGateway } from "./dapi/dapi-gateway";
import { createSimulatedMessageChannel } from "./simulated-channel";
import { createRepositories, createUnitOfWork } from "./unit-of-work";
import { createWhatsappMessageChannel } from "./whatsapp-channel";

export type CommunicationInfraOptions = {
	db: Database;
	/** D-API server key; without it WhatsApp stays disabled (simulator only). */
	dapiApiKey?: string;
	dapiBaseUrl?: string;
	/** Replaces the D-API client (tests). */
	gateway?: WhatsappGateway;
};

export function createCommunicationInfra(
	options: CommunicationInfraOptions,
): Pick<CommunicationDeps, "uow" | "clock" | "channel" | "gateway"> {
	const gateway =
		options.gateway ??
		createDApiGateway({
			apiKey: options.dapiApiKey ?? "",
			baseUrl: options.dapiBaseUrl,
		});
	return {
		uow: createUnitOfWork(options.db),
		clock: systemClock,
		gateway,
		channel: createWhatsappMessageChannel({
			connections: createRepositories(options.db).whatsappConnections,
			gateway,
			fallback: createSimulatedMessageChannel(),
		}),
	};
}

export { createDApiGateway } from "./dapi/dapi-gateway";
export { createSimulatedMessageChannel } from "./simulated-channel";
export { createRepositories, createUnitOfWork, UOW_SPAN } from "./unit-of-work";
export { createWhatsappMessageChannel } from "./whatsapp-channel";
