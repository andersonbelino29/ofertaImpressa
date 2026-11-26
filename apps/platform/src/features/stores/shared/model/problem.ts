import type { ApiError } from "@/lib/api/api-error";

export type FormFieldError = { name: string; message: string };

/**
 * Field errors of a Problem (`invalid_input`/`conflict` with `errors[]`) for
 * the fields the form has (first error per field). Nested paths
 * (`openingHours.2.to`) land on their top field; `aliases` maps API paths the
 * form shows under another name. `handled: false` means "show a toast".
 */
export function formErrorsFromProblem(
	error: ApiError,
	fields: readonly string[],
	aliases: Record<string, string> = {},
): { fields: FormFieldError[]; handled: boolean } {
	const result: FormFieldError[] = [];
	for (const fieldError of error.errors) {
		const path = fieldError.path.replace(/^body\./, "");
		const head = path.split(/[.[]/)[0] ?? path;
		const name = fields.includes(path)
			? path
			: (aliases[path] ?? (fields.includes(head) ? head : aliases[head]));
		if (!name || !fields.includes(name)) continue;
		if (!result.some((r) => r.name === name))
			result.push({ name, message: fieldError.message });
	}
	return { fields: result, handled: result.length > 0 };
}
