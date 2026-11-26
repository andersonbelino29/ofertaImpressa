import { unwrap } from "@/features/admin/lib/auth-action";
import type { Envelope } from "@/lib/api/api-client";
import { authApi } from "@/lib/api/clients";
import { authClient } from "@/lib/auth-client";
import {
	type ApiKey,
	type CreateApiKeyValues,
	type CreatedApiKey,
	ORGANIZATION_KEY_CONFIG,
} from "../model/api-keys";

export const apiKeysKeys = {
	all: ["auth", "api-keys"] as const,
	list: (organizationId: string) =>
		["auth", "api-keys", organizationId] as const,
};

/**
 * Issue through api-auth (`POST /v1/organization/api-keys`, picks the
 * permissions of the profile); list and revoke through Better Auth.
 */
export const apiKeysApi = {
	async list(organizationId: string): Promise<ApiKey[]> {
		const data = await unwrap(
			authClient.apiKey.list({
				query: { organizationId, configId: ORGANIZATION_KEY_CONFIG },
			}),
		);
		return ((data as { apiKeys?: unknown[] } | null)?.apiKeys ??
			[]) as ApiKey[];
	},
	async create(values: CreateApiKeyValues): Promise<CreatedApiKey> {
		const body = await authApi.post<Envelope<CreatedApiKey>>(
			"/v1/organization/api-keys",
			{ name: values.name.trim(), profile: values.profile },
		);
		return body.data;
	},
	revoke: (keyId: string) =>
		unwrap(
			authClient.apiKey.delete({ keyId, configId: ORGANIZATION_KEY_CONFIG }),
		),
};
