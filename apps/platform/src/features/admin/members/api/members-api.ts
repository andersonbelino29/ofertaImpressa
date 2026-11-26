import { unwrap } from "@/features/admin/lib/auth-action";
import type { ListEnvelope } from "@/lib/api/api-client";
import { authApi } from "@/lib/api/clients";
import { authClient } from "@/lib/auth-client";
import type { InvitableRole, Invitation, Member } from "../model/members";

export const membersKeys = {
	all: ["auth", "members"] as const,
	list: (search: string) => ["auth", "members", "list", search] as const,
	invitations: ["auth", "members", "invitations"] as const,
};

/**
 * Members come from api-auth (`GET /v1/organization/members`); invitations and
 * changes go through the Better Auth organization client (same server).
 */
export const membersApi = {
	async list(search = ""): Promise<{ items: Member[]; hasMore: boolean }> {
		const body = await authApi.get<ListEnvelope<Member>>(
			"/v1/organization/members",
			{ query: { limit: 100, search } },
		);
		return { items: body.data, hasMore: body.meta.page.hasMore };
	},
	async invitations(): Promise<Invitation[]> {
		return ((await unwrap(authClient.organization.listInvitations())) ??
			[]) as Invitation[];
	},
	invite: (input: { email: string; role: InvitableRole }) =>
		unwrap(authClient.organization.inviteMember(input)),
	updateRole: (input: { memberId: string; role: InvitableRole | "owner" }) =>
		unwrap(authClient.organization.updateMemberRole(input)),
	remove: (memberId: string) =>
		unwrap(authClient.organization.removeMember({ memberIdOrEmail: memberId })),
	cancelInvitation: (invitationId: string) =>
		unwrap(authClient.organization.cancelInvitation({ invitationId })),
};
