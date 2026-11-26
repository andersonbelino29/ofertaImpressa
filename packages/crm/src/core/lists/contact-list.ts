export const CONTACT_LIST_NAME_MAX = 120;
export const CONTACT_LIST_DESCRIPTION_MAX = 500;

/** A send list (Lista de envio). Archived lists are hidden everywhere. */
export type ContactList = {
	id: string;
	organizationId: string;
	name: string;
	description: string | null;
	archivedAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
};

export type ContactListView = ContactList & {
	/** Members that are not deleted contacts. */
	memberCount: number;
};

export type NewContactList = Omit<ContactList, "id">;

export type ContactListPatch = Partial<
	Pick<ContactList, "name" | "description" | "archivedAt" | "updatedAt">
>;
