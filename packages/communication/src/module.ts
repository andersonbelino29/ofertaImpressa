import type { TextModel } from "@offer-hub/ai";
import { CampaignService } from "./core/campaigns/message-campaign.service";
import { ConversationService } from "./core/conversations/conversation.service";
import { CopywritingService } from "./core/copywriting/copywriting.service";
import type {
	Clock,
	ContactDirectory,
	EventPublisher,
	MessageChannel,
	StoreLookup,
	UnitOfWork,
	WhatsappGateway,
} from "./core/ports";
import { createMessagingDirectory } from "./core/public-api";
import { WelcomeService } from "./core/welcome/welcome.service";
import {
	WhatsappConnectionService,
	type WhatsappSettings,
} from "./core/whatsapp/whatsapp-connection.service";
import { WhatsappTemplateService } from "./core/whatsapp/whatsapp-template.service";
import { WhatsappWebhookService } from "./core/whatsapp/whatsapp-webhook.service";

export type CommunicationDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	/** crm public API (audience, findContacts, touchLastMessage). */
	contacts: ContactDirectory;
	/** store-network directory (store names for `[LOJA]`). */
	stores: StoreLookup;
	channel: MessageChannel;
	/** D-API: the provider behind the WhatsApp connection and templates. */
	gateway: WhatsappGateway;
	/** D-API credentials of this environment (null = WhatsApp not enabled). */
	whatsapp: WhatsappSettings;
	model: TextModel;
};

export function createCommunicationModule(deps: CommunicationDeps) {
	const copywriting = new CopywritingService({ model: deps.model });
	const welcome = new WelcomeService({ ...deps, copywriting });
	return {
		welcome,
		campaigns: new CampaignService(deps),
		conversations: new ConversationService(deps),
		copywriting,
		whatsappConnection: new WhatsappConnectionService({
			...deps,
			settings: deps.whatsapp,
		}),
		whatsappTemplates: new WhatsappTemplateService(deps),
		whatsappWebhooks: new WhatsappWebhookService(deps),
		directory: createMessagingDirectory(welcome),
		channel: deps.channel,
	};
}

export type CommunicationModule = ReturnType<typeof createCommunicationModule>;
