// Access control
export type { Permissions } from "./access/permissions";
export {
	can,
	intersectPermissions,
	parsePermission,
	permissionsOf,
} from "./access/permissions";
export { permissionsSchema } from "./access/permissions.schema";
export type { RoleName } from "./access/roles";
export { isRoleName, roles } from "./access/roles";
export type { Permission, Resource } from "./access/statements";
export { ac, statement } from "./access/statements";
// API keys
export type { ApiKeyConfigId } from "./api-keys/api-key-config";
export {
	API_KEY_CONFIG,
	API_KEY_HEADER,
	API_KEY_PREFIX,
	configIdFromKey,
} from "./api-keys/api-key-config";
export type { ApiKeyProfile } from "./api-keys/api-key-profiles";
export {
	API_KEY_PROFILES,
	apiKeyPermissions,
	DEFAULT_API_KEY_PROFILE,
} from "./api-keys/api-key-profiles";
export type { AuditSink } from "./audit/audit-sink";
export { evlogAuditSink } from "./audit/audit-sink";
export type { AuthConfig } from "./config/auth-config";
export { AUTH_BASE_PATH } from "./config/base-path";
export { AUTH_COOKIE_PREFIX } from "./config/cookie-prefix";
export type { AuthContext, AuthKind } from "./context/auth-context";
export { resolveAuthContext } from "./context/resolve-auth-context";
export { ACCOUNT_TAGS, accountRoutes } from "./elysia/account-routes";
export { authPlugin } from "./elysia/auth-plugin";
export type { AuthRequirement } from "./elysia/auth-requirement";
export { assertRequirement } from "./elysia/auth-requirement";
export type { AuthErrorCode } from "./errors/auth-error";
export { AuthError } from "./errors/auth-error";
export type {
	SecurityRequirement,
	SecuritySchemeName,
} from "./openapi/security";
export { ANY_CREDENTIAL, anyOf, USER_SESSION } from "./openapi/security";
export type {
	Auth,
	AuthDeps,
	AuthEmail,
	AuthMailer,
	Session,
} from "./server/create-auth";
export { createAuth, logMailer } from "./server/create-auth";
export type { MemoryStorage } from "./storage/memory-storage";
export { createMemoryStorage } from "./storage/memory-storage";
export type { SecondaryStorage } from "./storage/secondary-storage";
