import type { OpenApiTag } from "@offer-hub/openapi";

export const conversationsTag = {
	name: "Conversations",
	description:
		"Messages of one contact (campaigns, welcome and manual messages). Manual messages stay `queued` while the channel is simulated.",
} satisfies OpenApiTag;
