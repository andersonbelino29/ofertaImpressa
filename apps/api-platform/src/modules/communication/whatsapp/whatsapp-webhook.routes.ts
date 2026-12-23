import type { CommunicationModule } from "@offer-hub/communication/module";
import { dataEnvelope, ok, problemResponses } from "@offer-hub/http";
import { DomainError } from "@offer-hub/kernel";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import { z } from "zod";
import { webhookParamsSchema, webhookResultSchema } from "./whatsapp.schemas";
import { whatsappWebhookTag } from "./whatsapp.tag";

/**
 * Public: D-API posts here. The token in the path is the only secret (no HMAC),
 * so an unknown token is a plain 404. A known token always answers 2xx, even
 * for a payload we cannot use: D-API would retry it 7 times for nothing.
 */
export function whatsappWebhookRoutes(deps: {
	communication: CommunicationModule;
}) {
	const { whatsappWebhooks } = deps.communication;

	return new Elysia({
		name: "whatsapp-webhook-routes",
		prefix: "/v1/webhooks/dapi",
	}).post(
		"/:token",
		async ({ params, body }) => {
			try {
				return ok(
					await trackOperation(
						"whatsapp.webhook",
						{},
						() => whatsappWebhooks.handle(params.token, body),
						(result) => ({ handled: result.handled, reason: result.reason }),
					),
				);
			} catch (error) {
				if (error instanceof DomainError && error.code === "invalid_input")
					return ok({ handled: false, reason: "invalid_payload" });
				throw error;
			}
		},
		{
			params: webhookParamsSchema,
			body: z.unknown(),
			response: {
				200: dataEnvelope(webhookResultSchema),
				...problemResponses(404),
			},
			detail: {
				tags: [whatsappWebhookTag.name],
				summary: "D-API webhook",
				description:
					"Events of one organization's WhatsApp connection: `session.created`, `connection.status`, `messages.received`, `message.delivered`, `message.read`. Idempotent. Public: the secret is the token in the URL.",
				security: [],
			},
		},
	);
}
