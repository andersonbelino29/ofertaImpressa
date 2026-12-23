import { apiKeyClient } from "@better-auth/api-key/client";
import {
	emailOTPClient,
	magicLinkClient,
	organizationClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { roles } from "../access/roles";
import { ac } from "../access/statements";

export function createAppAuthClient(baseURL: string) {
	return createAuthClient({
		baseURL,
		plugins: [
			magicLinkClient(),
			emailOTPClient(),
			organizationClient({ ac, roles }),
			apiKeyClient(),
		],
	});
}
