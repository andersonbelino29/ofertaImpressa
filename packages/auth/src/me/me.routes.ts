import { authErrorResponses, dataEnvelope, ok } from "@offer-hub/http";
import { Elysia } from "elysia";
import { authPlugin } from "../elysia/auth-plugin";
import { ANY_CREDENTIAL } from "../openapi/security";
import type { Auth } from "../server/create-auth";
import type { MeRepository } from "./me.repository";
import { meSchema } from "./me.schemas";
import { meTag } from "./me.tag";

export function meRoutes(deps: { auth: Auth; me: MeRepository }) {
	return new Elysia({ name: "me-routes" }).use(authPlugin(deps.auth)).get(
		"/v1/me",
		async ({ authContext }) => {
			const user = authContext.userId
				? await deps.me.findUser(authContext.userId)
				: null;
			return ok({ ...authContext, user });
		},
		{
			auth: true,
			response: { 200: dataEnvelope(meSchema), ...authErrorResponses },
			detail: {
				tags: [meTag.name],
				summary: "Who am I",
				description:
					"Credential type, active organization, role and effective permissions.",
				security: ANY_CREDENTIAL,
			},
		},
	);
}
