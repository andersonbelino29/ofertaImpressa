import { can } from "../access/permissions";
import type { Permission } from "../access/statements";
import type { AuthContext, AuthKind } from "../context/auth-context";
import { AuthError } from "../errors/auth-error";

export type AuthRequirement =
	| true
	| {
			permission?: Permission | Permission[];
			allow?: AuthKind[];
	  };

export function assertRequirement(
	ctx: AuthContext,
	requirement: AuthRequirement,
): void {
	if (requirement === true) return;

	if (requirement.allow && !requirement.allow.includes(ctx.kind)) {
		throw new AuthError("forbidden", {
			message: `This operation does not accept ${ctx.kind} credentials`,
			details: { allowed: requirement.allow },
		});
	}

	const required = [requirement.permission ?? []].flat();
	const missing = required.filter((permission) => !can(ctx, permission));
	if (missing.length > 0) {
		throw new AuthError("forbidden", {
			message: `Missing permission ${missing.join(", ")}`,
			details: { missing },
		});
	}
}
