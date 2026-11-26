import type { contactLists, contacts } from "@offer-hub/db/schema/crm";
import { DomainError } from "@offer-hub/kernel";
import type { Contact } from "../core/contacts/contact";
import { CONTACT_MESSAGES } from "../core/contacts/contact.schemas";
import type { ContactList } from "../core/lists/contact-list";
import { CONTACT_LIST_MESSAGES } from "../core/lists/contact-list.schemas";

type ContactRow = typeof contacts.$inferSelect;
type ContactListRow = typeof contactLists.$inferSelect;

export function toContact(row: ContactRow): Contact {
	return { ...row, tags: [...row.tags] };
}

export function toContactList(row: ContactListRow): ContactList {
	return { ...row };
}

const UNIQUE_FIELDS: Record<string, { field: string; message: string }> = {
	contacts_org_store_whatsapp_uidx: {
		field: "whatsapp",
		message: CONTACT_MESSAGES.whatsappTaken,
	},
	contact_lists_org_name_uidx: {
		field: "name",
		message: CONTACT_LIST_MESSAGES.nameTaken,
	},
};

type PgError = { code?: string; constraint?: string; message?: string };

/** Postgres unique violation (23505) → `conflict` on the field it protects. */
export function mapUniqueViolation(error: unknown): unknown {
	const pg = ((error as { cause?: unknown })?.cause ?? error) as PgError;
	if (pg?.code !== "23505") return error;
	const known = Object.entries(UNIQUE_FIELDS).find(
		([constraint]) =>
			pg.constraint === constraint || pg.message?.includes(constraint),
	);
	if (!known) return DomainError.conflict("Registro já existe.");
	return DomainError.conflict(known[1].message, { field: known[1].field });
}
