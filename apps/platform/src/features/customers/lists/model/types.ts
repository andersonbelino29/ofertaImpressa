/** `GET /v1/contact-lists` item (API shape, ISO dates). */
export type ContactList = {
	id: string;
	name: string;
	description: string | null;
	memberCount: number;
	createdAt: string;
	updatedAt: string;
};

export type ContactListInputBody = {
	name: string;
	description?: string | null;
	contactIds?: string[];
};

export type ContactListPatchBody = {
	name?: string;
	description?: string | null;
};
