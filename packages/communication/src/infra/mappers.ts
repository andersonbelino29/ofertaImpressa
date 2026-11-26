import type {
	messageCampaigns,
	messages,
	welcomeMessages,
} from "@offer-hub/db/schema/communication";
import type { MessageCampaign } from "../core/campaigns/message-campaign";
import type { Message } from "../core/conversations/message";
import type { WelcomeMessage } from "../core/welcome/welcome-message";

type CampaignRow = typeof messageCampaigns.$inferSelect;
type MessageRow = typeof messages.$inferSelect;
type WelcomeRow = typeof welcomeMessages.$inferSelect;

export function toCampaign(row: CampaignRow): MessageCampaign {
	return { ...row };
}

export function toMessage(row: MessageRow): Message {
	return { ...row };
}

export function toWelcome(row: WelcomeRow): WelcomeMessage {
	return { ...row };
}
