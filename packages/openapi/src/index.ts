export type {
	BetterAuthDocumentOptions,
	OpenApiCapableAuth,
} from "./better-auth/better-auth-document";
export { createBetterAuthDocument } from "./better-auth/better-auth-document";
export type { BetterAuthTag } from "./better-auth/better-auth-tags";
export {
	BETTER_AUTH_TAGS,
	tagForAuthPath,
} from "./better-auth/better-auth-tags";
export type { ApiDocsOptions } from "./core/create-api-docs";
export { createApiDocs } from "./core/create-api-docs";
export type { SecuritySchemeName } from "./core/security-schemes";
export {
	ANY_CREDENTIAL,
	anyOf,
	DEFAULT_API_KEY_HEADER,
	DEFAULT_SESSION_COOKIE,
	securitySchemes,
	USER_SESSION,
} from "./core/security-schemes";
export { sharedSchemas } from "./core/shared-schemas";
export type {
	OpenApiConfig,
	OpenApiTag,
	SecurityRequirement,
} from "./core/types";
