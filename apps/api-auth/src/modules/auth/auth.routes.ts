import { AUTH_BASE_PATH, type Auth } from "@offer-hub/auth";
import { AppError } from "@offer-hub/http";
import { Elysia } from "elysia";

const ALLOWED_METHODS = new Set(["GET", "POST"]);

export function authRoutes(auth: Auth) {
	return new Elysia({ name: "auth-routes" }).all(
		`${AUTH_BASE_PATH}/*`,
		({ request }) => {
			if (!ALLOWED_METHODS.has(request.method)) {
				throw new AppError(405, "method_not_allowed", "Method not allowed", {
					headers: { allow: "GET, POST" },
				});
			}
			return auth.handler(request);
		},
		{
			parse: "none",
			detail: { hide: true },
		},
	);
}
