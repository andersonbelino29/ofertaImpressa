import { type Permissions, permissionsOf } from "../access/permissions";

export const API_KEY_PROFILES = {
	readonly: {
		member: ["read"],
		company: ["read"],
		store: ["read"],
		kiosk: ["read"],
		promotion: ["read"],
		contact: ["read"],
		report: ["read"],
	},
	standard: withoutKeyManagement(permissionsOf("admin")),
} satisfies Record<string, Permissions>;

export type ApiKeyProfile = keyof typeof API_KEY_PROFILES;

export const DEFAULT_API_KEY_PROFILE: ApiKeyProfile = "readonly";

export function apiKeyPermissions(profile: ApiKeyProfile): Permissions {
	return API_KEY_PROFILES[profile];
}

function withoutKeyManagement(permissions: Permissions): Permissions {
	// keys never manage other keys nor read the ERP credentials
	const {
		apiKey: _apiKey,
		ac: _ac,
		integration: _integration,
		...rest
	} = permissions;
	return rest;
}
