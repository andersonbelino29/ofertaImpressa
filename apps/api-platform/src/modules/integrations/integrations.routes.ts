import type { TextModel } from "@offer-hub/ai";
import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import type { CommunicationModule } from "@offer-hub/communication/module";
import { authErrorResponses, dataEnvelope, ok } from "@offer-hub/http";
import { Elysia } from "elysia";
import {
	integrationsStatus,
	integrationsStatusSchema,
} from "./integrations.schemas";
import { integrationsTag } from "./integrations.tag";

export function integrationsRoutes(deps: {
	auth: Auth;
	ai: TextModel;
	communication: CommunicationModule;
}) {
	return new Elysia({ name: "integrations-routes", prefix: "/v1/integrations" })
		.use(authPlugin(deps.auth))
		.get(
			"/status",
			async ({ authContext }) => {
				const whatsapp = await deps.communication.whatsappConnection.status(
					authContext.organizationId,
				);
				return ok(integrationsStatus(deps.ai, whatsapp.status === "connected"));
			},
			{
				auth: true,
				response: {
					200: dataEnvelope(integrationsStatusSchema),
					...authErrorResponses,
				},
				detail: {
					tags: [integrationsTag.name],
					summary: "Integrations status",
					description:
						"Any member of the active organization. `ai.configured` only says a key is set on the server; it does not call the provider. `messaging` is `whatsapp` once the organization's number is connected (details in `/v1/whatsapp`).",
					security: ANY_CREDENTIAL,
				},
			},
		);
}
