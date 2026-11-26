import { z } from "zod";
import { roleLabels } from "@/config/access";

/** `GET /v1/organization/members` (api-auth). */
export type Member = {
	id: string;
	role: string;
	createdAt: string;
	user: { id: string; name: string; email: string };
};

/** Better Auth organization invitation. */
export type Invitation = {
	id: string;
	email: string;
	role: string;
	status: string;
	expiresAt: string | Date;
};

export type InvitableRole = "admin" | "member";
export const INVITABLE_ROLES: InvitableRole[] = ["admin", "member"];

/** "Proprietário", "Administrador", "Operador". */
export function roleLabel(role: string) {
	return roleLabels[role] ?? role;
}

export function roleBadgeVariant(role: string) {
	if (role === "owner") return "default" as const;
	if (role === "admin") return "secondary" as const;
	return "outline" as const;
}

/** Owners first, then admins, then operators; by name inside each role. */
export function sortMembers(members: readonly Member[]) {
	const rank = (role: string) =>
		role === "owner" ? 0 : role === "admin" ? 1 : 2;
	return [...members].sort(
		(a, b) =>
			rank(a.role) - rank(b.role) ||
			a.user.name.localeCompare(b.user.name, "pt-BR"),
	);
}

/** Pending and not expired. */
export function pendingInvitations(
	invitations: readonly Invitation[],
	now = new Date(),
) {
	return invitations.filter(
		(invitation) =>
			invitation.status === "pending" &&
			new Date(invitation.expiresAt).getTime() > now.getTime(),
	);
}

/**
 * What the signed-in user may do to a member row. Nobody changes or removes
 * themself here; only an owner touches another owner (Better Auth enforces it).
 */
export function memberActions(
	member: Member,
	viewer: {
		userId?: string;
		role?: string;
		canUpdate: boolean;
		canDelete: boolean;
	},
) {
	const self = member.user.id === viewer.userId;
	const ownerOnly = member.role === "owner" && viewer.role !== "owner";
	return {
		self,
		changeRole: viewer.canUpdate && !self && !ownerOnly,
		remove: viewer.canDelete && !self && !ownerOnly,
	};
}

export function initials(name: string) {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	const first = parts[0]?.[0] ?? "";
	const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
	return (first + last).toUpperCase() || "?";
}

export type InviteValues = { email: string; role: InvitableRole };

type Translate = (key: string) => string;

export function inviteSchema(t: Translate) {
	return z.object({
		email: z
			.string()
			.trim()
			.toLowerCase()
			.pipe(z.email(t("emailInvalid"))),
		role: z.enum(["admin", "member"]),
	});
}

/** `Members.errors.*` key of a Better Auth organization error code. */
export function memberErrorKey(code: string) {
	switch (code) {
		case "USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION":
			return "alreadyMember";
		case "USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION":
			return "alreadyInvited";
		case "YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER":
		case "YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER":
			return "lastOwner";
		case "YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION":
		case "YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE":
		case "YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER":
		case "YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER":
		case "YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION":
			return "forbidden";
		default:
			return "generic";
	}
}

/** `10/11/2026` (Brasília). */
export function formatDate(value: string | Date) {
	return new Intl.DateTimeFormat("pt-BR", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		timeZone: "America/Sao_Paulo",
	}).format(new Date(value));
}

export function filterMembers(members: readonly Member[], search: string) {
	const term = search.trim().toLocaleLowerCase("pt-BR");
	if (!term) return [...members];
	return members.filter(
		(member) =>
			member.user.name.toLocaleLowerCase("pt-BR").includes(term) ||
			member.user.email.toLocaleLowerCase("pt-BR").includes(term),
	);
}
