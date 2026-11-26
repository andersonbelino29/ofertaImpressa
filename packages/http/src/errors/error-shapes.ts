import type { FieldError } from "../schemas/problem.schema";

export type CodedError = Error & {
	code: string;
	status?: number;
	fix?: string;
	details?: Record<string, unknown>;
	errors?: FieldError[];
	headers?: Record<string, string>;
	retryAfter?: number;
};

const CODED_ERROR_NAMES = new Set(["AppError", "AuthError", "DomainError"]);

export function isCodedError(error: unknown): error is CodedError {
	return (
		error instanceof Error &&
		CODED_ERROR_NAMES.has(error.name) &&
		typeof (error as { code?: unknown }).code === "string"
	);
}

export function isBetterAuthError(
	error: unknown,
): error is Error & { statusCode: number; body?: { code?: string } } {
	return (
		error instanceof Error &&
		error.name === "APIError" &&
		typeof (error as { statusCode?: unknown }).statusCode === "number"
	);
}

export function validationErrors(error: unknown): FieldError[] {
	const all = (error as { all?: unknown }).all;
	if (!Array.isArray(all)) return [];
	return all.map((issue: Record<string, unknown>) => ({
		path: String(issue.path ?? "")
			.replace(/^\//, "")
			.replaceAll("/", "."),
		message: String(issue.summary ?? issue.message ?? "Invalid value"),
	}));
}
