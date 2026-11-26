import type { OpenApiTag } from "@offer-hub/openapi";

export const contactsTag = {
	name: "Contacts",
	description:
		"Contacts (Contatos) of the active organization: registry, tabs and totals, bulk actions, spreadsheet import and CSV export. WhatsApp is always 11 digits, unique per store.",
} satisfies OpenApiTag;
