import type { createAuthMiddleware } from "better-auth/api";
import { maskEmail } from "evlog/better-auth";

export type HookContext = Parameters<
	Parameters<typeof createAuthMiddleware>[0]
>[0];
export type Target = { type: string; id: string; [key: string]: unknown };
export type AuditedEndpoint = {
	action: string;
	target?: (
		ctx: HookContext,
		returned: Record<string, unknown>,
	) => Target | undefined;
};

const str = (value: unknown) => (typeof value === "string" ? value : undefined);
const body = (ctx: HookContext) => (ctx.body ?? {}) as Record<string, unknown>;
const maybeEmail = (value: string) =>
	value.includes("@") ? maskEmail(value) : value;

export const AUDITED: Record<string, AuditedEndpoint> = {
	"/sign-up/email": { action: "auth.sign_up" },
	"/sign-in/email": { action: "auth.sign_in" },
	"/sign-out": { action: "auth.sign_out" },
	"/organization/create": {
		action: "organization.create",
		target: (_ctx, r) => idTarget("organization", r.id),
	},
	"/organization/set-active": {
		action: "organization.set_active",
		target: (ctx) => idTarget("organization", body(ctx).organizationId),
	},
	"/organization/invite-member": {
		action: "organization.invite_member",
		target: (ctx, r) =>
			idTarget("invitation", r.id, {
				organizationId: str(r.organizationId) ?? str(body(ctx).organizationId),
				role: str(body(ctx).role),
			}),
	},
	"/organization/accept-invitation": {
		action: "organization.accept_invitation",
		target: (ctx) => idTarget("invitation", body(ctx).invitationId),
	},
	"/organization/remove-member": {
		action: "organization.remove_member",
		target: (ctx) => {
			const id = str(body(ctx).memberIdOrEmail);
			return id ? { type: "member", id: maybeEmail(id) } : undefined;
		},
	},
	"/organization/update-member-role": {
		action: "organization.update_member_role",
		target: (ctx) =>
			idTarget("member", body(ctx).memberId, {
				role: body(ctx).role,
			}),
	},
	"/api-key/create": {
		action: "api_key.create",
		target: (_ctx, r) =>
			idTarget("api_key", r.id, {
				configId: str(r.configId),
				referenceId: str(r.referenceId),
			}),
	},
	"/api-key/delete": {
		action: "api_key.delete",
		target: (ctx) => idTarget("api_key", body(ctx).keyId),
	},
};

function idTarget(
	type: string,
	id: unknown,
	extra: Record<string, unknown> = {},
): Target | undefined {
	return typeof id === "string" ? { type, id, ...extra } : undefined;
}
