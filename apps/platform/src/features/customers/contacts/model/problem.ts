import type { ApiError } from "@/lib/api/api-error";

export type FormFieldError = { name: string; message: string };

/**
 * Field errors of a Problem (`invalid_input` or `conflict` with `errors[]`)
 * for the fields the form has (the server message is already in Portuguese);
 * the rest goes to a toast.
 */
export function formErrorsFromProblem(
	error: ApiError,
	fields: readonly string[],
): { fields: FormFieldError[]; handled: boolean } {
	const result: FormFieldError[] = [];
	for (const fieldError of error.errors) {
		const name = fieldError.path.split(".")[0] ?? fieldError.path;
		if (!fields.includes(name)) continue;
		if (!result.some((r) => r.name === name))
			result.push({ name, message: fieldError.message });
	}
	return { fields: result, handled: result.length > 0 };
}
