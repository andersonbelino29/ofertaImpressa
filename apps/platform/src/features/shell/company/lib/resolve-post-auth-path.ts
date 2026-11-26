import { authClient } from "@/lib/auth-client";
import { APP_HOME_PATH, CREATE_ORGANIZATION_PATH } from "./paths";

export async function resolvePostAuthPath(callbackUrl: string | null) {
	const listed = await authClient.organization.list();
	if (listed.error) return callbackUrl ?? APP_HOME_PATH;

	const organizations = listed.data ?? [];
	if (organizations.length === 0) return CREATE_ORGANIZATION_PATH;

	const session = await authClient.getSession();
	const activeId = session.data?.session.activeOrganizationId;
	const first = organizations[0];
	if (!activeId && first) {
		await authClient.organization.setActive({ organizationId: first.id });
	}

	return callbackUrl ?? APP_HOME_PATH;
}
