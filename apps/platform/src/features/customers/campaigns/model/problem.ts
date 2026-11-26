import type { ApiError } from "@/lib/api/api-error";
import { CAMPAIGN_FORM_FIELDS } from "./campaign-form";

export type FormFieldError = {
	name: (typeof CAMPAIGN_FORM_FIELDS)[number];
	message: string;
};

/** Field errors of a Problem for the fields the campaign form has. */
export function campaignFieldErrors(error: ApiError): FormFieldError[] {
	const result: FormFieldError[] = [];
	for (const fieldError of error.errors) {
		const name = CAMPAIGN_FORM_FIELDS.find(
			(field) => field === fieldError.path,
		);
		if (name && !result.some((r) => r.name === name))
			result.push({ name, message: fieldError.message });
	}
	return result;
}

/**
 * Text for an AI failure: the API's Portuguese title, or the MVP fallback when
 * the server hid it (5xx) or the network failed.
 */
export function aiErrorMessage(error: unknown, fallback: string): string {
	const apiError = error as Partial<ApiError> | null;
	if (!apiError || typeof apiError.status !== "number") return fallback;
	if (apiError.status === 0 || apiError.code === "internal") return fallback;
	return apiError.message || fallback;
}
