/**
 * OpenAPI security requirements of the credentials `resolveAuthContext`
 * accepts. Here (not in `@offer-hub/openapi`) so auth routes can declare
 * them without a dependency cycle; the openapi package re-exports them.
 */
export type SecuritySchemeName = "cookieAuth" | "bearerAuth" | "apiKeyAuth";

export type SecurityRequirement = Record<string, string[]>[];

export function anyOf(...schemes: SecuritySchemeName[]): SecurityRequirement {
	return schemes.map((name) => ({ [name]: [] }));
}

export const ANY_CREDENTIAL = anyOf("cookieAuth", "bearerAuth", "apiKeyAuth");

export const USER_SESSION = anyOf("cookieAuth", "bearerAuth");
