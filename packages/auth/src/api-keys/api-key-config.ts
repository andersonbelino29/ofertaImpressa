export const API_KEY_HEADER = "x-api-key";

export const API_KEY_CONFIG = {
	user: "user",
	org: "organization",
} as const;

export type ApiKeyConfigId =
	(typeof API_KEY_CONFIG)[keyof typeof API_KEY_CONFIG];

export const API_KEY_PREFIX: Record<ApiKeyConfigId, string> = {
	user: "usr_",
	organization: "org_",
};

export function configIdFromKey(key: string): ApiKeyConfigId | null {
	for (const [configId, prefix] of Object.entries(API_KEY_PREFIX)) {
		if (key.startsWith(prefix)) return configId as ApiKeyConfigId;
	}
	return null;
}
