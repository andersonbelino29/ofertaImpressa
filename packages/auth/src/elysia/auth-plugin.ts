import { Elysia } from "elysia";
import { resolveAuthContext } from "../context/resolve-auth-context";
import type { Auth } from "../server/create-auth";
import { type AuthRequirement, assertRequirement } from "./auth-requirement";

export function authPlugin(auth: Auth) {
	return new Elysia({ name: "ofertahub-auth" }).macro({
		auth: (requirement: AuthRequirement) => ({
			async resolve({ request }) {
				const authContext = await resolveAuthContext(auth, request.headers);
				assertRequirement(authContext, requirement);
				return { authContext };
			},
		}),
	});
}
