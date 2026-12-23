import type {
	messageCampaigns,
	messages,
	welcomeMessages,
	whatsappConnections,
	whatsappTemplates,
} from "@offer-hub/db/schema/communication";
import type { MessageCampaign } from "../core/campaigns/message-campaign";
import type { Message } from "../core/conversations/message";
import type { WelcomeMessage } from "../core/welcome/welcome-message";
import type { WhatsappConnection } from "../core/whatsapp/whatsapp-connection";
import type { WhatsappTemplate } from "../core/whatsapp/whatsapp-template";

type CampaignRow = typeof messageCampaigns.$inferSelect;
type MessageRow = typeof messages.$inferSelect;
type WelcomeRow = typeof welcomeMessages.$inferSelect;
type ConnectionRow = typeof whatsappConnections.$inferSelect;
type TemplateRow = typeof whatsappTemplates.$inferSelect;

export function toCampaign(row: CampaignRow): MessageCampaign {
	return { ...row };
}

export function toMessage(row: MessageRow): Message {
	return { ...row };
}

export function toWelcome(row: WelcomeRow): WelcomeMessage {
	return { ...row };
}

export function toWhatsappConnection(row: ConnectionRow): WhatsappConnection {
	return { ...row };
}

export function toWhatsappTemplate(row: TemplateRow): WhatsappTemplate {
	return { ...row, variables: [...row.variables] };
}
