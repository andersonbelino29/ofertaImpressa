import type { OpenApiTag } from "@offer-hub/openapi";

export const conversationsTag = {
	name: "Conversations",
	description:
		"Messages of one contact (campaigns, welcome and manual messages). Manual messages leave through the connected WhatsApp number (free text inside the customer's 24h window, an approved template outside it); without a number they are only recorded.",
} satisfies OpenApiTag;
