import type { OpenApiTag } from "@offer-hub/openapi";

export const messageCampaignsTag = {
	name: "Message campaigns",
	description:
		"Campanhas: a message sent to the active contacts with consent of a store or list. The channel is simulated today: messages are recorded as `sent` and nothing leaves the platform. Scheduled campaigns are sent by a timer in the API.",
} satisfies OpenApiTag;
