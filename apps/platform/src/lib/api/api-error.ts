export type FieldError = { path: string; message: string; code?: string };

/** RFC 9457 Problem as the APIs send it. */
export type Problem = {
	type?: string;
	code: string;
	title: string;
	status: number;
	fix?: string;
	details?: Record<string, unknown>;
	errors?: FieldError[];
	requestId?: string;
	traceId?: string;
};

/** Every failed API call: a Problem from the server, or `network_error`. */
export class ApiError extends Error {
	override readonly name = "ApiError";
	readonly status: number;
	readonly code: string;
	readonly fix?: string;
	readonly details?: Record<string, unknown>;
	readonly errors: FieldError[];
	readonly requestId: string;
	readonly traceId: string;

	constructor(problem: Problem) {
		super(problem.title);
		this.status = problem.status;
		this.code = problem.code;
		this.fix = problem.fix;
		this.details = problem.details;
		this.errors = problem.errors ?? [];
		this.requestId = problem.requestId ?? "";
		this.traceId = problem.traceId ?? "";
	}

	/** What support needs to find the request in Loki/Tempo: `requestId · traceId`. */
	get supportCode(): string {
		return [this.requestId, this.traceId].filter(Boolean).join(" · ");
	}

	get isForbidden(): boolean {
		return this.status === 403;
	}

	/** Field errors keyed by path (first error per field). */
	fieldErrors(): Record<string, FieldError> {
		const result: Record<string, FieldError> = {};
		for (const error of this.errors) result[error.path] ??= error;
		return result;
	}
}

function isProblem(body: unknown): body is Problem {
	return (
		typeof body === "object" &&
		body !== null &&
		typeof (body as Problem).code === "string" &&
		typeof (body as Problem).status === "number"
	);
}

/** Builds the ApiError of a non-2xx response, falling back to the headers. */
export async function apiErrorFrom(
	response: Response,
	sent: { requestId: string; traceId: string },
): Promise<ApiError> {
	const body = await response.json().catch(() => null);
	const requestId = response.headers.get("x-request-id") ?? sent.requestId;
	const traceId = response.headers.get("x-trace-id") ?? sent.traceId;
	if (isProblem(body)) {
		return new ApiError({
			...body,
			requestId: body.requestId || requestId,
			traceId: body.traceId || traceId,
		});
	}
	return new ApiError({
		code: response.status >= 500 ? "internal" : "unknown",
		title: response.statusText || "Request failed",
		status: response.status,
		requestId,
		traceId,
	});
}

export function networkError(sent: { requestId: string; traceId: string }) {
	return new ApiError({
		code: "network_error",
		title: "Network error",
		status: 0,
		...sent,
	});
}
