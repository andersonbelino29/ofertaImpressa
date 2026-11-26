import { ACCOUNT_TAGS, type Auth, accountRoutes } from "@offer-hub/auth";
import type { Database } from "@offer-hub/db";
import { createApi, type HealthCheck } from "@offer-hub/http";
import { createApiDocs } from "@offer-hub/openapi";
import type { AuthApiConfig } from "./auth-api-config";
import { authRoutes } from "./modules/auth/auth.routes";

const AUTH_API_DESCRIPTION = [
	"Authentication for every OfertaHub client (web, mobile, integrations).",
	"",
	"- **Browser**: the session cookie is set on sign-in/sign-up.",
	"- **Non-browser**: read the `set-auth-token` response header and send it as `Authorization: Bearer <token>`.",
	"- **Organizations**: after sign-up, create one and call `set-active`; platform APIs act on the active organization.",
	"- **Account**: `GET /v1/me` (caller, active organization, permissions), members (`?search=`) and organization API keys (`org_…`, sent as `x-api-key`).",
].join("\n");

export type AuthApiDeps = {
	auth: Auth;
	db: Database;
	checks: HealthCheck[];
	config: AuthApiConfig;
};

export async function createAuthApi({ auth, db, checks, config }: AuthApiDeps) {
	return createApi({
		name: config.serviceName,
		version: config.version,
		environment: config.environment,
		cors: { origin: config.corsOrigin },
		docs: await createApiDocs({
			title: "OfertaHub Auth API",
			version: config.version,
			environment: config.environment,
			publicUrl: config.publicUrl,
			description: AUTH_API_DESCRIPTION,
			tags: ACCOUNT_TAGS,
			betterAuth: auth,
		}),
		checks,
	})
		.use(authRoutes(auth))
		.use(accountRoutes({ auth, db }));
}
