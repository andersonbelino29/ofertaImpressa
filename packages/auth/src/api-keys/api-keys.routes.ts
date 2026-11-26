import { created, dataEnvelope, inputErrorResponses } from "@offer-hub/http";
import { Elysia } from "elysia";
import { authPlugin } from "../elysia/auth-plugin";
import { USER_SESSION } from "../openapi/security";
import type { Auth } from "../server/create-auth";
import {
	createApiKeyBodySchema,
	createdApiKeySchema,
} from "./api-keys.schemas";
import type { ApiKeysService } from "./api-keys.service";
import { apiKeysTag } from "./api-keys.tag";

export function apiKeysRoutes(deps: { auth: Auth; apiKeys: ApiKeysService }) {
	return new Elysia({ name: "api-keys-routes" })
		.use(authPlugin(deps.auth))
		.post(
			"/api-keys",
			async ({ authContext, body }) =>
				created(
					await deps.apiKeys.issueOrganizationKey({
						organizationId: authContext.organizationId,
						userId: authContext.userId as string,
						body,
					}),
				),
			{
				auth: { permission: "apiKey:create", allow: ["user"] },
				body: createApiKeyBodySchema,
				response: {
					201: dataEnvelope(createdApiKeySchema),
					...inputErrorResponses,
				},
				detail: {
					tags: [apiKeysTag.name],
					summary: "Issue an organization API key",
					description:
						"Users only (API keys cannot mint keys). The key value is returned once.",
					security: USER_SESSION,
				},
			},
		);
}
