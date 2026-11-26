/** Stable error codes and their HTTP status (documented in docs/architecture.md). */
export const STATUS_BY_CODE: Record<string, number> = {
	invalid_input: 400,
	unauthenticated: 401,
	invalid_api_key: 401,
	forbidden: 403,
	no_active_organization: 403,
	not_a_member: 403,
	not_found: 404,
	route_not_found: 404,
	method_not_allowed: 405,
	conflict: 409,
	rate_limited: 429,
	internal: 500,
};

export function codeForStatus(status: number): string {
	if (status === 400) return "invalid_input";
	if (status === 401) return "unauthenticated";
	if (status === 403) return "forbidden";
	if (status === 404) return "not_found";
	if (status === 409) return "conflict";
	if (status === 429) return "rate_limited";
	return status >= 500 ? "internal" : "invalid_input";
}
