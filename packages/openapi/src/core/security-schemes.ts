import { API_KEY_HEADER, AUTH_COOKIE_PREFIX } from "@offer-hub/auth";

export type { SecuritySchemeName } from "@offer-hub/auth";
export { ANY_CREDENTIAL, anyOf, USER_SESSION } from "@offer-hub/auth";

export const DEFAULT_SESSION_COOKIE = `${AUTH_COOKIE_PREFIX}.session_token`;
export const DEFAULT_API_KEY_HEADER = API_KEY_HEADER;

export function securitySchemes(
	options: { cookieName?: string; apiKeyHeader?: string } = {},
) {
	return {
		cookieAuth: {
			type: "apiKey" as const,
			in: "cookie" as const,
			name: options.cookieName ?? DEFAULT_SESSION_COOKIE,
			description: "Better Auth session cookie (browser apps).",
		},
		bearerAuth: {
			type: "http" as const,
			scheme: "bearer",
			description:
				"Session token from the `set-auth-token` header of sign-in/sign-up (non-browser clients).",
		},
		apiKeyAuth: {
			type: "apiKey" as const,
			in: "header" as const,
			name: options.apiKeyHeader ?? DEFAULT_API_KEY_HEADER,
			description: "Organization (`org_…`) or user (`usr_…`) API key.",
		},
	};
}
