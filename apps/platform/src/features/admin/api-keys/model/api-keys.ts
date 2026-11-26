import { z } from "zod";

/** Organization API key as Better Auth lists it (the secret is never listed). */
export type ApiKey = {
	id: string;
	name: string | null;
	start: string | null;
	prefix?: string | null;
	enabled: boolean;
	createdAt: string | Date;
	expiresAt: string | Date | null;
	lastRequest: string | Date | null;
	metadata: { profile?: string } | null;
};

/** `POST /v1/organization/api-keys` (api-auth): the key value comes once. */
export type CreatedApiKey = {
	id: string;
	name: string | null;
	key: string;
	start: string | null;
	profile: ApiKeyProfile;
};

export const API_KEY_PROFILES = ["readonly", "standard"] as const;
export type ApiKeyProfile = (typeof API_KEY_PROFILES)[number];

/** Better Auth configuration of the organization keys (`org_…`). */
export const ORGANIZATION_KEY_CONFIG = "organization";

export const API_KEY_HEADER = "x-api-key";

export function keyProfile(key: Pick<ApiKey, "metadata">): ApiKeyProfile {
	const profile = key.metadata?.profile;
	return profile === "standard" ? "standard" : "readonly";
}

/** `org_AbC1••••` — what is safe to show of a key. */
export function maskedKey(key: Pick<ApiKey, "start" | "prefix">) {
	return `${key.start ?? key.prefix ?? ""}••••••••`;
}

export function sortKeys(keys: readonly ApiKey[]) {
	return [...keys].sort(
		(a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
	);
}

export type CreateApiKeyValues = { name: string; profile: ApiKeyProfile };

type Translate = (key: string) => string;

export function createApiKeySchema(t: Translate) {
	return z.object({
		name: z.string().trim().min(1, t("nameRequired")).max(32, t("nameMax")),
		profile: z.enum(API_KEY_PROFILES),
	});
}
