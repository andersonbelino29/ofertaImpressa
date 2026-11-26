import { defineRelationsPart } from "drizzle-orm";

import { messageCampaigns } from "./message-campaigns";
import { messages } from "./messages";

export const communicationRelations = defineRelationsPart(
	{ messageCampaigns, messages },
	(r) => ({
		messageCampaigns: {
			messages: r.many.messages({
				from: r.messageCampaigns.id,
				to: r.messages.campaignId,
			}),
		},
		messages: {
			campaign: r.one.messageCampaigns({
				from: r.messages.campaignId,
				to: r.messageCampaigns.id,
			}),
		},
	}),
);
