import type { Database } from "@offer-hub/db";
import { span } from "@offer-hub/telemetry";
import type { CommunicationRepositories, UnitOfWork } from "../core/ports";
import { createMessageRepository } from "./repositories/message.repository";
import { createMessageCampaignRepository } from "./repositories/message-campaign.repository";
import { createWelcomeMessageRepository } from "./repositories/welcome-message.repository";

export function createRepositories(db: Database): CommunicationRepositories {
	return {
		welcome: createWelcomeMessageRepository(db),
		campaigns: createMessageCampaignRepository(db),
		messages: createMessageRepository(db),
	};
}

export const UOW_SPAN = "communication.uow";

export function createUnitOfWork(db: Database): UnitOfWork {
	return {
		repos: createRepositories(db),
		run(work) {
			return span(UOW_SPAN, () =>
				db.transaction((tx) => work(createRepositories(tx))),
			);
		},
	};
}
