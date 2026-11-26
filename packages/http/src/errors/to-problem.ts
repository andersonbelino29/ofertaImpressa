import { getCorrelationId, getTraceId } from "@offer-hub/telemetry";
import type { FieldError, Problem } from "../schemas/problem.schema";
import { codeForStatus, STATUS_BY_CODE } from "./error-codes";
import {
	isBetterAuthError,
	isCodedError,
	validationErrors,
} from "./error-shapes";

export const DEFAULT_ERRORS_BASE_URL = "https://docs.ofertahub.com/errors";

export type ProblemResult = {
	problem: Problem;
	headers: Record<string, string>;
};

export type ToProblemOptions = {
	errorsBaseUrl?: string;
};

export function toProblem(
	error: unknown,
	elysiaCode?: string | number,
	options: ToProblemOptions = {},
): ProblemResult {
	const base = options.errorsBaseUrl ?? DEFAULT_ERRORS_BASE_URL;
	const headers: Record<string, string> = {};
	let status = 500;
	let code = "internal";
	let title = "Internal server error";
	let fix: string | undefined;
	let details: Record<string, unknown> | undefined;
	let errors: FieldError[] | undefined;
	/** A coded error with an explicit 5xx (e.g. "IA não configurada") is deliberate: its message is safe to show. */
	let deliberate = false;

	if (isCodedError(error)) {
		deliberate = error.status !== undefined && error.status >= 500;
		code = error.code;
		status = error.status ?? STATUS_BY_CODE[code] ?? 400;
		title = error.message;
		fix = error.fix;
		details = error.details;
		errors = error.errors;
		Object.assign(headers, error.headers);
		if (error.retryAfter !== undefined)
			headers["retry-after"] = String(error.retryAfter);
	} else if (elysiaCode === "VALIDATION") {
		status = 400;
		code = "invalid_input";
		title = "Request validation failed";
		fix = "Correct the fields listed in `errors` and retry.";
		errors = validationErrors(error);
	} else if (elysiaCode === "PARSE") {
		status = 400;
		code = "invalid_input";
		title = "Malformed request body";
		fix = "Send a valid body matching the Content-Type header.";
	} else if (elysiaCode === "NOT_FOUND") {
		status = 404;
		code = "route_not_found";
		title = "Route not found";
		fix = "Check the method and path against /docs.";
	} else if (isBetterAuthError(error)) {
		status = error.statusCode;
		code = codeForStatus(status);
		title = error.message;
		details = error.body?.code ? { authCode: error.body.code } : undefined;
	}

	if (status >= 500 && deliberate) {
		details = undefined;
		errors = undefined;
	} else if (status >= 500) {
		code = "internal";
		title = "Internal server error";
		fix = "Retry later. If it persists, contact support with the requestId.";
		details = undefined;
		errors = undefined;
	}

	return {
		headers,
		problem: {
			type: `${base}/${code}`,
			code,
			title,
			status,
			...(fix ? { fix } : {}),
			...(details ? { details } : {}),
			...(errors?.length ? { errors } : {}),
			requestId: getCorrelationId() ?? "",
			...(getTraceId() ? { traceId: getTraceId() } : {}),
		},
	};
}
