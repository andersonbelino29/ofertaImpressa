/** Origem: Totem, Simulação Totem, Importação, Manual. */
export const CONTACT_SOURCES = [
	"kiosk",
	"simulation",
	"import",
	"manual",
] as const;
export type ContactSource = (typeof CONTACT_SOURCES)[number];

export const CONTACT_STATUSES = ["active", "inactive"] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

/** Tabs of the Contatos screen: Todos · Novos · Ativos · Inativos. */
export const CONTACT_TABS = ["all", "new", "active", "inactive"] as const;
export type ContactTab = (typeof CONTACT_TABS)[number];

export const CONTACT_NAME_MIN = 3;
export const CONTACT_NAME_MAX = 80;
export const CONTACT_TAGS_MAX = 20;
export const CONTACT_TAG_MAX = 40;
export const CONTACT_NOTES_MAX = 1000;

/** "Novos" = created in the last 72 h ("aguardando boas-vindas"). */
export const NEW_CONTACT_WINDOW_MS = 72 * 60 * 60 * 1000;

export type Contact = {
	id: string;
	organizationId: string;
	storeId: string;
	name: string;
	/** DDD + 9 + number, 11 digits, never masked. */
	whatsapp: string;
	consent: boolean;
	consentAt: Date | null;
	source: ContactSource;
	status: ContactStatus;
	tags: string[];
	notes: string | null;
	lastMessageAt: Date | null;
	deletedAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
};

export type NewContact = Omit<Contact, "id">;

export type ContactPatch = Partial<
	Pick<
		Contact,
		| "name"
		| "whatsapp"
		| "consent"
		| "consentAt"
		| "status"
		| "tags"
		| "notes"
		| "lastMessageAt"
		| "deletedAt"
		| "updatedAt"
	>
>;

/** Start of the "Novos" window for `now`. */
export function newContactsSince(now: Date): Date {
	return new Date(now.getTime() - NEW_CONTACT_WINDOW_MS);
}

export function isNewContact(contact: Pick<Contact, "createdAt">, now: Date) {
	return contact.createdAt.getTime() >= newContactsSince(now).getTime();
}

/**
 * Tags as typed (`Cliente frequente; Açougue | vip`): split on `,` `;` `|`,
 * trimmed, empty dropped, duplicates (ignoring case) removed.
 */
export function splitTags(text: string): string[] {
	return normalizeTags(text.split(/[,;|]/));
}

export function normalizeTags(tags: readonly string[]): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	for (const raw of tags) {
		const tag = raw.trim().replace(/\s+/g, " ");
		const key = tag.toLocaleLowerCase("pt-BR");
		if (!tag || seen.has(key)) continue;
		seen.add(key);
		out.push(tag);
	}
	return out;
}

/** Existing tags first, then the new ones, limited to the maximum allowed. */
export function mergeTags(
	current: readonly string[],
	added: readonly string[],
): string[] {
	return normalizeTags([...current, ...added])
		.filter((tag) => tag.length <= CONTACT_TAG_MAX)
		.slice(0, CONTACT_TAGS_MAX);
}
