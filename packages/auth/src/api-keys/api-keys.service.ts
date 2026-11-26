import type { Auth } from "../server/create-auth";
import { API_KEY_CONFIG } from "./api-key-config";
import { apiKeyPermissions } from "./api-key-profiles";
import type { CreateApiKeyBody, CreatedApiKey } from "./api-keys.schemas";

export function createApiKeysService(auth: Auth) {
	return {
		async issueOrganizationKey(input: {
			organizationId: string;
			userId: string;
			body: CreateApiKeyBody;
		}): Promise<CreatedApiKey> {
			const permissions = apiKeyPermissions(input.body.profile);
			const key = await auth.api.createApiKey({
				body: {
					configId: API_KEY_CONFIG.org,
					organizationId: input.organizationId,
					userId: input.userId,
					name: input.body.name,
					permissions,
					metadata: { profile: input.body.profile },
				},
			});
			return {
				id: key.id,
				name: key.name ?? null,
				key: key.key,
				start: key.start ?? null,
				profile: input.body.profile,
				permissions,
			};
		},
	};
}

export type ApiKeysService = ReturnType<typeof createApiKeysService>;
