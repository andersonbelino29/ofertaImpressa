import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	whatsappConnectInputSchema,
	whatsappTemplateInputSchema,
} from "@offer-hub/communication";
import type { CommunicationModule } from "@offer-hub/communication/module";
import {
	created,
	dataEnvelope,
	inputErrorResponses,
	noContent,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import { z } from "zod";
import {
	connectSessionSchema,
	templateParamsSchema,
	toStatusResponse,
	toTemplateResponse,
	whatsappStatusSchema,
	whatsappTemplateSchema,
} from "./whatsapp.schemas";
import { whatsappTag } from "./whatsapp.tag";

const docs = (summary: string, description?: string) => ({
	tags: [whatsappTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

/** Connection (status, connect-session, disconnect) and templates of the organization. */
export function whatsappRoutes(deps: {
	auth: Auth;
	communication: CommunicationModule;
}) {
	const { whatsappConnection, whatsappTemplates } = deps.communication;

	return new Elysia({ name: "whatsapp-routes", prefix: "/v1/whatsapp" })
		.use(authPlugin(deps.auth))
		.get(
			"/",
			async ({ authContext }) =>
				ok(
					toStatusResponse(
						await whatsappConnection.status(authContext.organizationId),
					),
				),
			{
				auth: { permission: "messaging:read" },
				response: {
					200: dataEnvelope(whatsappStatusSchema),
					...problemResponses(401, 403),
				},
				detail: docs(
					"WhatsApp connection status",
					"`not_connected` until the onboarding starts; `pending` while D-API has not confirmed; `connected` once `session.created` arrives.",
				),
			},
		)
		.post(
			"/connect-session",
			async ({ authContext, body }) =>
				ok(
					await trackOperation(
						"whatsapp.connect_session",
						{ mode: body.mode },
						() =>
							whatsappConnection.startConnect(authContext.organizationId, body),
					),
				),
			{
				auth: { permission: "messaging:manage" },
				body: whatsappConnectInputSchema,
				response: {
					200: dataEnvelope(connectSessionSchema),
					...inputErrorResponses,
					...problemResponses(409, 503),
				},
				detail: docs(
					"Start connecting a WhatsApp number",
					"Stores a `pending` connection with a new webhook secret and returns what the browser needs to open D-API's popup (`publishableKey`, `mode`, `webhookUrl`, `metadata`). 409 while a number is already connected; 503 when D-API is not configured in this environment.",
				),
			},
		)
		.delete(
			"/",
			async ({ authContext }) =>
				ok(
					toStatusResponse(
						await trackOperation("whatsapp.disconnect", {}, () =>
							whatsappConnection.disconnect(authContext.organizationId),
						),
					),
				),
			{
				auth: { permission: "messaging:manage" },
				response: {
					200: dataEnvelope(whatsappStatusSchema),
					...problemResponses(401, 403, 404, 502),
				},
				detail: docs(
					"Disconnect the WhatsApp number",
					"Removes the number on D-API. The conversation history stays.",
				),
			},
		)
		.get(
			"/templates",
			async ({ authContext }) =>
				ok(
					(await whatsappTemplates.list(authContext.organizationId)).map(
						toTemplateResponse,
					),
				),
			{
				auth: { permission: "messaging:read" },
				response: {
					200: dataEnvelope(z.array(whatsappTemplateSchema)),
					...problemResponses(401, 403),
				},
				detail: docs("List message templates", "Newest first."),
			},
		)
		.post(
			"/templates",
			async ({ authContext, body }) =>
				created(
					toTemplateResponse(
						await trackOperation(
							"whatsapp.template.create",
							{},
							() => whatsappTemplates.create(authContext.organizationId, body),
							(template) => ({ templateId: template.id }),
						),
					),
				),
			{
				auth: { permission: "messaging:manage" },
				body: whatsappTemplateInputSchema,
				response: {
					201: dataEnvelope(whatsappTemplateSchema),
					...inputErrorResponses,
					...problemResponses(409, 502),
				},
				detail: docs(
					"Create a message template",
					"Submits the text to Meta's review (`[NOME]` and `[LOJA]` become `{{n}}`). Starts `pending`. 409 without a connected number or when the name already exists.",
				),
			},
		)
		.post(
			"/templates/sync",
			async ({ authContext }) =>
				ok(
					(
						await trackOperation("whatsapp.template.sync", {}, () =>
							whatsappTemplates.sync(authContext.organizationId),
						)
					).map(toTemplateResponse),
				),
			{
				auth: { permission: "messaging:manage" },
				response: {
					200: dataEnvelope(z.array(whatsappTemplateSchema)),
					...problemResponses(401, 403, 409, 502),
				},
				detail: docs(
					"Refresh the review status of the templates",
					"Asks D-API for the status Meta gave each template and updates ours.",
				),
			},
		)
		.delete(
			"/templates/:id",
			async ({ authContext, params }) => {
				await trackOperation(
					"whatsapp.template.delete",
					{ templateId: params.id },
					() => whatsappTemplates.remove(authContext.organizationId, params.id),
				);
				return noContent();
			},
			{
				auth: { permission: "messaging:manage" },
				params: templateParamsSchema,
				response: { ...inputErrorResponses, ...problemResponses(404, 502) },
				detail: {
					...docs(
						"Delete a message template",
						"Also deletes it on Meta (every language of that name) when a number is connected.",
					),
					responses: { 204: { description: "Deleted" } },
				},
			},
		);
}
