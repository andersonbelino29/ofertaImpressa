import type { z } from "zod";
import { DomainError, type FieldError } from "../errors/domain-error";

export function fieldErrorsOf(error: z.ZodError): FieldError[] {
	return error.issues.map((issue) => ({
		path: issue.path.map(String).join("."),
		message: issue.message,
		code: issue.code,
	}));
}

/**
 * Validates `raw`; a failure is `invalid_input` with one entry per field, never
 * a 500. Services parse their input again because workers and tests call them
 * without going through the routes.
 */
export function parse<T>(schema: z.ZodType<T>, raw: unknown): T {
	const result = schema.safeParse(raw);
	if (!result.success)
		throw DomainError.invalidInput(fieldErrorsOf(result.error));
	return result.data;
}
