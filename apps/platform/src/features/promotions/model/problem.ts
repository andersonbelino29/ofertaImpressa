import { ApiError } from "@/lib/api/api-error";

/**
 * Field errors of a Problem keyed by path (`name`, `items.0.priceCents`,
 * first message per path). The server messages are already in Portuguese.
 */
export function fieldErrorsOf(error: unknown): Record<string, string> {
	if (!(error instanceof ApiError)) return {};
	const result: Record<string, string> = {};
	for (const fieldError of error.errors)
		result[fieldError.path] ??= fieldError.message;
	return result;
}

/** What a toast shows for a failed call: the Portuguese `fix`, else the title. */
export function messageOf(error: unknown): string {
	if (error instanceof ApiError) return error.fix || error.message;
	return error instanceof Error ? error.message : String(error);
}
