import { authClient } from "@/lib/auth-client";

export type OrganizationAccess =
	| { status: "ready"; organizationId: string }
	| { status: "needs_select" }
	| { status: "none" }
	| { status: "error" };

/** Reads session + memberships. Never auto-activates — the user picks the market. */
export async function resolveOrganizationAccess(): Promise<OrganizationAccess> {
	const listed = await authClient.organization.list();
	if (listed.error) return { status: "error" };

	const organizations = listed.data ?? [];
	if (organizations.length === 0) return { status: "none" };

	const session = await authClient.getSession();
	const activeId = session.data?.session.activeOrganizationId ?? null;
	if (
		activeId &&
		organizations.some((organization) => organization.id === activeId)
	) {
		return { status: "ready", organizationId: activeId };
	}

	return { status: "needs_select" };
}
