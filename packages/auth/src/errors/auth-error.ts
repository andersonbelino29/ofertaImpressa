export type AuthErrorCode =
	| "unauthenticated"
	| "no_active_organization"
	| "not_a_member"
	| "invalid_api_key"
	| "forbidden"
	| "rate_limited";

type AuthErrorStatus = 401 | 403 | 429;

const DEFAULTS: Record<
	AuthErrorCode,
	{ status: AuthErrorStatus; message: string; fix: string }
> = {
	unauthenticated: {
		status: 401,
		message: "Authentication required",
		fix: "Send a session cookie, an `Authorization: Bearer <token>` header or an `x-api-key` header.",
	},
	invalid_api_key: {
		status: 401,
		message: "Invalid, disabled or expired API key",
		fix: "Check the key value or issue a new key.",
	},
	no_active_organization: {
		status: 403,
		message: "No active organization in this session",
		fix: "Call POST /api/auth/organization/set-active with an organizationId.",
	},
	not_a_member: {
		status: 403,
		message: "You are not a member of the active organization",
		fix: "Ask an organization admin for an invitation or switch organization.",
	},
	forbidden: {
		status: 403,
		message: "Missing permission",
		fix: "Ask an organization administrator for access.",
	},
	rate_limited: {
		status: 429,
		message: "API key rate limit exceeded",
		fix: "Wait for `Retry-After` seconds before retrying.",
	},
};

export class AuthError extends Error {
	override readonly name = "AuthError";
	readonly status: AuthErrorStatus;
	readonly fix: string;
	readonly details?: Record<string, unknown>;
	readonly retryAfter?: number;

	constructor(
		readonly code: AuthErrorCode,
		options: {
			message?: string;
			details?: Record<string, unknown>;
			retryAfter?: number;
		} = {},
	) {
		const defaults = DEFAULTS[code];
		super(options.message ?? defaults.message);
		this.status = defaults.status;
		this.fix = defaults.fix;
		this.details = options.details;
		this.retryAfter = options.retryAfter;
	}
}
