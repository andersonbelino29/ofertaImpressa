import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import { manualMessageInputSchema } from "@offer-hub/communication";
import type { CommunicationModule } from "@offer-hub/communication/module";
import {
	created,
	dataEnvelope,
	inputErrorResponses,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import { z } from "zod";
import {
	contactParamsSchema,
	messageSchema,
	toMessageResponse,
} from "./conversations.schemas";
import { conversationsTag } from "./conversations.tag";

const docs = (summary: string, description?: string) => ({
	tags: [conversationsTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

export function conversationsRoutes(deps: {
	auth: Auth;
	communication: CommunicationModule;
}) {
	const { conversations } = deps.communication;

	return new Elysia({
		name: "conversations-routes",
		prefix: "/v1/conversations",
	})
		.use(authPlugin(deps.auth))
		.get(
			"/:contactId/messages",
			async ({ authContext, params }) =>
				ok(
					(
						await conversations.messages(
							authContext.organizationId,
							params.contactId,
						)
					).map(toMessageResponse),
				),
			{
				auth: { permission: "messaging:read" },
				params: contactParamsSchema,
				response: {
					200: dataEnvelope(z.array(messageSchema)),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Messages of a contact",
					"Oldest first, the last 200. 404 when the contact does not exist in the organization.",
				),
			},
		)
		.post(
			"/:contactId/messages",
			async ({ authContext, params, body }) =>
				created(
					toMessageResponse(
						await trackOperation(
							"message.send_manual",
							{ contactId: params.contactId },
							() =>
								conversations.send(
									authContext.organizationId,
									params.contactId,
									body,
								),
							(message) => ({ messageId: message.id }),
						),
					),
				),
			{
				auth: { permission: "messaging:send" },
				params: contactParamsSchema,
				body: manualMessageInputSchema,
				response: {
					201: dataEnvelope(messageSchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs(
					"Send a manual message",
					"Outbound `manual` message sent through the connected WhatsApp number (`sent`, or `failed` when the provider refuses); with no number it is only recorded. 409 `outside_window` when the customer has not written in 24h and no `templateId` is given. `templateId` sends an approved template instead of free text. Updates the contact's last message time.",
				),
			},
		);
}
