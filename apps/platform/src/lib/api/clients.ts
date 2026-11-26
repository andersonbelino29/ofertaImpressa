import { createApiClient } from "./api-client";

/** Business API (`/v1/stores`, `/v1/networks`, `/v1/geo`). */
export const platformApi = createApiClient(
	process.env.NEXT_PUBLIC_SERVER_URL?.trim() || "http://localhost:3000",
);

/** Auth API: the caller (`/v1/me`), members and API keys. */
export const authApi = createApiClient(
	process.env.NEXT_PUBLIC_AUTH_URL?.trim() || "http://localhost:3002",
);
