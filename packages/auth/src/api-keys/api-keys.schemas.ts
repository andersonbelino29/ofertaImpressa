import { z } from "zod";
import { permissionsSchema } from "../access/permissions.schema";
import { API_KEY_PROFILES, type ApiKeyProfile } from "./api-key-profiles";

const profiles = Object.keys(API_KEY_PROFILES) as [
	ApiKeyProfile,
	...ApiKeyProfile[],
];

export const apiKeyProfileSchema = z
	.enum(profiles)
	.describe("Permission bundle granted to the key")
	.meta({ id: "ApiKeyProfile" });

export const createApiKeyBodySchema = z
	.object({
		name: z.string().min(1).max(32),
		profile: apiKeyProfileSchema.default("readonly"),
	})
	.meta({ id: "CreateApiKey" });

export const createdApiKeySchema = z
	.object({
		id: z.string(),
		name: z.string().nullable(),
		key: z.string().describe("Shown once. Store it securely."),
		start: z.string().nullable().describe("First characters, safe to display"),
		profile: apiKeyProfileSchema,
		permissions: permissionsSchema,
	})
	.meta({ id: "CreatedApiKey" });

export type CreateApiKeyBody = z.infer<typeof createApiKeyBodySchema>;
export type CreatedApiKey = z.infer<typeof createdApiKeySchema>;
