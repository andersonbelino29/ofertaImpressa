import { authClient } from "@/lib/auth-client";

type EnsureResult =
	| { ok: true; organizationId: string }
	| { ok: false; reason: "list_error" | "none" | "set_active_error" };

/**
 * Makes sure the session has an active market (organization).
 * Call after login and on app boot — the UI must not pretend one is selected.
 */
export async function ensureActiveOrganization(): Promise<EnsureResult> {
	const listed = await authClient.organization.list();
	if (listed.error) return { ok: false, reason: "list_error" };

	const organizations = listed.data ?? [];
	const first = organizations[0];
	if (!first) return { ok: false, reason: "none" };

	const session = await authClient.getSession();
	const activeId = session.data?.session.activeOrganizationId ?? null;
	if (
		activeId &&
		organizations.some((organization) => organization.id === activeId)
	) {
		return { ok: true, organizationId: activeId };
	}

	const result = await authClient.organization.setActive({
		organizationId: first.id,
	});
	if (result.error) return { ok: false, reason: "set_active_error" };

	const confirmed = await authClient.getSession();
	const organizationId = confirmed.data?.session.activeOrganizationId ?? null;
	if (!organizationId) return { ok: false, reason: "set_active_error" };

	return { ok: true, organizationId };
}
