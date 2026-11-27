import { ensureActiveOrganization } from "./ensure-active-organization";
import { APP_HOME_PATH, CREATE_ORGANIZATION_PATH } from "./paths";

export async function resolvePostAuthPath(callbackUrl: string | null) {
	const ensured = await ensureActiveOrganization();
	if (!ensured.ok && ensured.reason === "none") {
		return CREATE_ORGANIZATION_PATH;
	}
	// list/setActive errors: still enter the app — OrganizationGate retries and surfaces them
	return callbackUrl ?? APP_HOME_PATH;
}
