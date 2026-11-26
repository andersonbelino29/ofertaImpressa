import {
	CONTACT_LIST_DESCRIPTION_MAX,
	CONTACT_LIST_MESSAGES,
	CONTACT_LIST_NAME_MAX,
} from "@offer-hub/crm";
import { z } from "zod";
import type {
	ContactList,
	ContactListInputBody,
	ContactListPatchBody,
} from "./types";

/** Same rules as `contactListInputSchema` (crm core), shaped for the form. */
export const listFormSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, CONTACT_LIST_MESSAGES.name)
		.max(CONTACT_LIST_NAME_MAX, CONTACT_LIST_MESSAGES.nameMax),
	description: z
		.string()
		.max(CONTACT_LIST_DESCRIPTION_MAX, CONTACT_LIST_MESSAGES.description),
});

export type ListFormValues = z.infer<typeof listFormSchema>;

export const LIST_FORM_FIELDS = ["name", "description", "contactIds"] as const;

export const emptyListForm = (): ListFormValues => ({
	name: "",
	description: "",
});

export const listFormValues = (list: ContactList): ListFormValues => ({
	name: list.name,
	description: list.description ?? "",
});

export function toListPatch(values: ListFormValues): ContactListPatchBody {
	return {
		name: values.name.trim(),
		description: values.description.trim() || null,
	};
}

export function toListInput(
	values: ListFormValues,
	contactIds: readonly string[],
): ContactListInputBody {
	return {
		...toListPatch(values),
		name: values.name.trim(),
		contactIds: [...contactIds],
	};
}

/** Selecting every visible result keeps the ones already chosen. */
export function selectAll(
	selected: readonly string[],
	visible: readonly string[],
): string[] {
	return [...new Set([...selected, ...visible])];
}

export function toggleId(selected: readonly string[], id: string): string[] {
	return selected.includes(id)
		? selected.filter((value) => value !== id)
		: [...selected, id];
}
