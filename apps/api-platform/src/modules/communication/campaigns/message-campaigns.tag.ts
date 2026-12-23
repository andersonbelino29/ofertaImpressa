import type { OpenApiTag } from "@offer-hub/openapi";

export const messageCampaignsTag = {
	name: "Message campaigns",
	description:
		"Campanhas: a message sent to the active contacts with consent of a store or list. With a connected WhatsApp number every recipient gets the campaign's approved template; without one the channel is simulated: messages are recorded as `sent` and nothing leaves the platform. Scheduled campaigns are sent by a timer in the API.",
} satisfies OpenApiTag;
