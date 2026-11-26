import type { TextModel } from "@offer-hub/ai";
import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import { authErrorResponses, dataEnvelope, ok } from "@offer-hub/http";
import { Elysia } from "elysia";
import {
	integrationsStatus,
	integrationsStatusSchema,
} from "./integrations.schemas";
import { integrationsTag } from "./integrations.tag";

export function integrationsRoutes(deps: { auth: Auth; ai: TextModel }) {
	return new Elysia({ name: "integrations-routes", prefix: "/v1/integrations" })
		.use(authPlugin(deps.auth))
		.get("/status", () => ok(integrationsStatus(deps.ai)), {
			auth: true,
			response: {
				200: dataEnvelope(integrationsStatusSchema),
				...authErrorResponses,
			},
			detail: {
				tags: [integrationsTag.name],
				summary: "Integrations status",
				description:
					"Any member of the active organization. `ai.configured` only says a key is set on the server; it does not call the provider.",
				security: ANY_CREDENTIAL,
			},
		});
}
