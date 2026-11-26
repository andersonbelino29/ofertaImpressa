import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	improveWelcomeInputSchema,
	welcomeMessageInputSchema,
} from "@offer-hub/communication";
import type { CommunicationModule } from "@offer-hub/communication/module";
import {
	dataEnvelope,
	inputErrorResponses,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import { copyResultSchema } from "../campaigns/message-campaigns.schemas";
import {
	storeParamsSchema,
	toWelcomeResponse,
	welcomeMessageSchema,
} from "./welcome-messages.schemas";
import { welcomeMessagesTag } from "./welcome-messages.tag";

const docs = (summary: string, description?: string) => ({
	tags: [welcomeMessagesTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

export function welcomeMessagesRoutes(deps: {
	auth: Auth;
	communication: CommunicationModule;
}) {
	const { welcome } = deps.communication;

	return new Elysia({
		name: "welcome-messages-routes",
		prefix: "/v1/welcome-messages",
	})
		.use(authPlugin(deps.auth))
		.post(
			"/improve",
			async ({ body }) =>
				ok(
					await trackOperation("welcome_message.improve", {}, () =>
						welcome.improve(body),
					),
				),
			{
				auth: { permission: "messaging:manage" },
				body: improveWelcomeInputSchema,
				response: {
					200: dataEnvelope(copyResultSchema),
					...inputErrorResponses,
					...problemResponses(429, 502, 503),
				},
				detail: docs(
					"Improve a welcome message with AI",
					"Keeps `[NOME]` and `[LOJA]` exactly and never invents offers, prices or dates; when the model drops a placeholder the answer is rejected (502 `ai_placeholders_changed`). Body ≤ 6000 chars.",
				),
			},
		)
		.get(
			"/:storeId",
			async ({ authContext, params }) =>
				ok(
					toWelcomeResponse(
						await welcome.get(authContext.organizationId, params.storeId),
					),
				),
			{
				auth: { permission: "messaging:read" },
				params: storeParamsSchema,
				response: {
					200: dataEnvelope(welcomeMessageSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Get the welcome message of a store",
					"The default text (`isDefault: true`, `updatedAt: null`) while none was saved.",
				),
			},
		)
		.put(
			"/:storeId",
			async ({ authContext, params, body }) =>
				ok(
					toWelcomeResponse(
						await trackOperation(
							"welcome_message.save",
							{ storeId: params.storeId },
							() =>
								welcome.save(authContext.organizationId, params.storeId, body),
						),
					),
				),
			{
				auth: { permission: "messaging:manage" },
				params: storeParamsSchema,
				body: welcomeMessageInputSchema,
				response: {
					200: dataEnvelope(welcomeMessageSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Save the welcome message of a store",
					"Body ≤ 1000 chars.",
				),
			},
		);
}
