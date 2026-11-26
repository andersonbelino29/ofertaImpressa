import {
	CONTACT_MESSAGES,
	CONTACT_NAME_MAX,
	CONTACT_NAME_MIN,
	CONTACT_NOTES_MAX,
	CONTACT_TAG_MAX,
	CONTACT_TAGS_MAX,
	type ContactStatus,
	normalizeTags,
} from "@offer-hub/crm";
import { normalizeMobile } from "@offer-hub/kernel";
import { z } from "zod";
import { formatWhatsapp } from "./format";
import type { Contact, ContactInputBody, ContactPatchBody } from "./types";

/** Same rules as `contactInputSchema` (crm core), shaped for the form. */
export const contactFormSchema = z.object({
	storeId: z.string(),
	name: z
		.string()
		.trim()
		.min(CONTACT_NAME_MIN, CONTACT_MESSAGES.name)
		.max(CONTACT_NAME_MAX, CONTACT_MESSAGES.name),
	whatsapp: z
		.string()
		.refine(
			(value) => normalizeMobile(value) !== null,
			CONTACT_MESSAGES.whatsapp,
		),
	status: z.enum(["active", "inactive"]),
	consent: z.boolean(),
	tags: z
		.array(z.string().max(CONTACT_TAG_MAX, CONTACT_MESSAGES.tags))
		.max(CONTACT_TAGS_MAX, CONTACT_MESSAGES.tags),
	notes: z.string().max(CONTACT_NOTES_MAX, CONTACT_MESSAGES.notes),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;

/** Fields the API may point at (`errors[].path`). */
export const CONTACT_FORM_FIELDS = [
	"storeId",
	"name",
	"whatsapp",
	"status",
	"consent",
	"tags",
	"notes",
] as const;

export function emptyContactForm(storeId = ""): ContactFormValues {
	return {
		storeId,
		name: "",
		whatsapp: "",
		status: "active",
		consent: true,
		tags: [],
		notes: "",
	};
}

export function contactFormValues(contact: Contact): ContactFormValues {
	return {
		storeId: contact.storeId,
		name: contact.name,
		whatsapp: formatWhatsapp(contact.whatsapp),
		status: contact.status as ContactStatus,
		consent: contact.consent,
		tags: [...contact.tags],
		notes: contact.notes ?? "",
	};
}

export function toContactInput(values: ContactFormValues): ContactInputBody {
	return {
		storeId: values.storeId,
		...toContactPatch(values),
	} as ContactInputBody;
}

export function toContactPatch(values: ContactFormValues): ContactPatchBody {
	return {
		name: values.name.trim(),
		whatsapp: normalizeMobile(values.whatsapp) ?? values.whatsapp,
		status: values.status,
		consent: values.consent,
		tags: normalizeTags(values.tags),
		notes: values.notes.trim() || null,
	};
}
