import type { Auth } from "@offer-hub/auth";
import type { CommunicationModule } from "@offer-hub/communication/module";
import { Elysia } from "elysia";
import { messageCampaignsRoutes } from "./campaigns/message-campaigns.routes";
import { messageCampaignsTag } from "./campaigns/message-campaigns.tag";
import { conversationsRoutes } from "./conversations/conversations.routes";
import { conversationsTag } from "./conversations/conversations.tag";
import { welcomeMessagesRoutes } from "./welcome/welcome-messages.routes";
import { welcomeMessagesTag } from "./welcome/welcome-messages.tag";
import { whatsappRoutes } from "./whatsapp/whatsapp.routes";
import { whatsappTag, whatsappWebhookTag } from "./whatsapp/whatsapp.tag";
import { whatsappWebhookRoutes } from "./whatsapp/whatsapp-webhook.routes";

export {
	DEFAULT_SCHEDULER_INTERVAL_MS,
	type SchedulerLogger,
	startCampaignScheduler,
} from "./campaign-scheduler";

export const communicationTags = [
	messageCampaignsTag,
	welcomeMessagesTag,
	conversationsTag,
	whatsappTag,
	whatsappWebhookTag,
];

export function communicationModule(deps: {
	auth: Auth;
	communication: CommunicationModule;
}) {
	return new Elysia({ name: "communication-module" })
		.use(messageCampaignsRoutes(deps))
		.use(welcomeMessagesRoutes(deps))
		.use(conversationsRoutes(deps))
		.use(whatsappRoutes(deps))
		.use(whatsappWebhookRoutes(deps));
}
