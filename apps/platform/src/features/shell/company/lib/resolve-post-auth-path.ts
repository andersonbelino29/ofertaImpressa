import { selectOrganizationPath } from "./paths";

/**
 * After sign-in, send the user to pick a market.
 * Do not call organization.list here — the session cookie may not be ready yet
 * and a UNAUTHORIZED response bounces the flow back to /login.
 */
export async function resolvePostAuthPath(callbackUrl: string | null) {
	return selectOrganizationPath(callbackUrl);
}
