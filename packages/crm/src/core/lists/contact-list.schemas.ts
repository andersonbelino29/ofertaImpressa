import { z } from "zod";
import { contactIdsSchema } from "../contacts/contact.schemas";
import {
	CONTACT_LIST_DESCRIPTION_MAX,
	CONTACT_LIST_NAME_MAX,
} from "./contact-list";

export const CONTACT_LIST_MESSAGES = {
	name: "Informe o nome da lista.",
	nameMax: `Informe um nome de até ${CONTACT_LIST_NAME_MAX} caracteres.`,
	nameTaken: "Já existe uma lista com este nome.",
	description: `Use até ${CONTACT_LIST_DESCRIPTION_MAX} caracteres na descrição.`,
} as const;

export const contactListNameSchema = z
	.string()
	.trim()
	.min(1, CONTACT_LIST_MESSAGES.name)
	.max(CONTACT_LIST_NAME_MAX, CONTACT_LIST_MESSAGES.nameMax);

const descriptionSchema = z
	.string()
	.trim()
	.max(CONTACT_LIST_DESCRIPTION_MAX, CONTACT_LIST_MESSAGES.description)
	.nullable()
	.overwrite((value) => value || null);

export const contactListInputSchema = z
	.object({
		name: contactListNameSchema,
		description: descriptionSchema.default(null),
		/** Initial members; the list may be created empty. */
		contactIds: z
			.array(z.uuid())
			.max(5000)
			.default([])
			.overwrite((ids) => [...new Set(ids)]),
	})
	.meta({ id: "ContactListInput" });

export const contactListPatchSchema = z
	.object({
		name: contactListNameSchema,
		description: descriptionSchema,
	})
	.partial()
	.meta({ id: "ContactListPatch" });

export const contactListMembersInputSchema = z
	.object({ contactIds: contactIdsSchema })
	.meta({ id: "ContactListMembersInput" });

export type ContactListInput = z.input<typeof contactListInputSchema>;
export type ContactListPatchInput = z.input<typeof contactListPatchSchema>;
