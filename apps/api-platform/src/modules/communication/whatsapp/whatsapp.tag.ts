import type { OpenApiTag } from "@offer-hub/openapi";

export const whatsappTag = {
	name: "WhatsApp",
	description:
		"The organization's own WhatsApp number through D-API (official API): connect in `normal` or `coexistence` mode, status, disconnect and message templates (reviewed by Meta, required outside the 24h window).",
} satisfies OpenApiTag;

export const whatsappWebhookTag = {
	name: "WhatsApp webhooks",
	description:
		"Public endpoint D-API posts events to. The secret is in the URL (D-API does not sign webhooks).",
} satisfies OpenApiTag;
