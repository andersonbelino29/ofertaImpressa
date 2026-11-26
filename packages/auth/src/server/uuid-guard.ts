import { APIError, createAuthMiddleware } from "better-auth/api";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Request fields that hold primary keys (Postgres `uuid` columns). */
const ID_FIELDS = [
	"id",
	"organizationId",
	"memberId",
	"invitationId",
	"keyId",
	"userId",
	"teamId",
];

function invalidIdField(input: unknown): string | undefined {
	if (!input || typeof input !== "object") return undefined;
	const values = input as Record<string, unknown>;
	for (const field of ID_FIELDS) {
		const value = values[field];
		if (typeof value === "string" && !UUID.test(value)) return field;
	}
	// Accepts a member id or an email.
	const memberIdOrEmail = values.memberIdOrEmail;
	if (
		typeof memberIdOrEmail === "string" &&
		!memberIdOrEmail.includes("@") &&
		!UUID.test(memberIdOrEmail)
	) {
		return "memberIdOrEmail";
	}
	return undefined;
}

/**
 * `hooks.before`: rejects malformed ids with 400 before they reach Postgres,
 * where casting them to `uuid` would fail and surface as a 500.
 */
export const uuidGuard = createAuthMiddleware(async (ctx) => {
	const field = invalidIdField(ctx.body) ?? invalidIdField(ctx.query);
	if (field) {
		throw new APIError("BAD_REQUEST", {
			message: `${field} must be a UUID`,
			code: "INVALID_ID",
		});
	}
});
