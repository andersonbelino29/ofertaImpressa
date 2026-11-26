import type { Database } from "@offer-hub/db";
import { Elysia } from "elysia";
import { apiKeysRoutes } from "../api-keys/api-keys.routes";
import { createApiKeysService } from "../api-keys/api-keys.service";
import { createMeRepository } from "../me/me.repository";
import { meRoutes } from "../me/me.routes";
import { meTag } from "../me/me.tag";
import { createMembersRepository } from "../members/members.repository";
import { membersRoutes } from "../members/members.routes";
import type { Auth } from "../server/create-auth";

/**
 * OpenAPI sections of `accountRoutes`. Members and API keys share the
 * sections of Better Auth's own endpoints ("Members", "API Keys").
 */
export const ACCOUNT_TAGS = [meTag];

/**
 * The caller and the tenant: `GET /v1/me`, `GET /v1/organization/members`
 * (`?search=`), `POST /v1/organization/api-keys`. Served by api-auth only;
 * other APIs don't duplicate them.
 */
export function accountRoutes(deps: { auth: Auth; db: Database }) {
	return new Elysia({ name: "account-routes" })
		.use(meRoutes({ auth: deps.auth, me: createMeRepository(deps.db) }))
		.use(
			new Elysia({
				name: "organization-account-routes",
				prefix: "/v1/organization",
			})
				.use(
					membersRoutes({
						auth: deps.auth,
						members: createMembersRepository(deps.db),
					}),
				)
				.use(
					apiKeysRoutes({
						auth: deps.auth,
						apiKeys: createApiKeysService(deps.auth),
					}),
				),
		);
}
