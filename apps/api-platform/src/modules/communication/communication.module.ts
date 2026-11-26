import type { Auth } from "@offer-hub/auth";
import type { CommunicationModule } from "@offer-hub/communication/module";
import { Elysia } from "elysia";
import { messageCampaignsRoutes } from "./campaigns/message-campaigns.routes";
import { messageCampaignsTag } from "./campaigns/message-campaigns.tag";
import { conversationsRoutes } from "./conversations/conversations.routes";
import { conversationsTag } from "./conversations/conversations.tag";
import { welcomeMessagesRoutes } from "./welcome/welcome-messages.routes";
import { welcomeMessagesTag } from "./welcome/welcome-messages.tag";

export {
	DEFAULT_SCHEDULER_INTERVAL_MS,
	type SchedulerLogger,
	startCampaignScheduler,
} from "./campaign-scheduler";

export const communicationTags = [
	messageCampaignsTag,
	welcomeMessagesTag,
	conversationsTag,
];

export function communicationModule(deps: {
	auth: Auth;
	communication: CommunicationModule;
}) {
	return new Elysia({ name: "communication-module" })
		.use(messageCampaignsRoutes(deps))
		.use(welcomeMessagesRoutes(deps))
		.use(conversationsRoutes(deps));
}
