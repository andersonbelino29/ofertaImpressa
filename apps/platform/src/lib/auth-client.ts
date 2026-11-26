import { createAppAuthClient } from "@offer-hub/auth/client";

const authUrl =
	process.env.NEXT_PUBLIC_AUTH_URL?.trim() || "http://localhost:3002";

export const authClient = createAppAuthClient(authUrl);
