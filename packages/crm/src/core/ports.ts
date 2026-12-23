import type {
	Clock,
	EventPublisher as KernelEventPublisher,
	Page,
	PageResult,
	SortDirection,
} from "@offer-hub/kernel";
import type {
	Contact,
	ContactPatch,
	ContactSource,
	ContactStatus,
	ContactTab,
	NewContact,
} from "./contacts/contact";
import type {
	ContactList,
	ContactListPatch,
	ContactListView,
	NewContactList,
} from "./lists/contact-list";

export type { Clock, Page, PageResult, SortDirection };

export const CONTACT_SORT_FIELDS = ["createdAt", "name"] as const;
export type ContactSortField = (typeof CONTACT_SORT_FIELDS)[number];
export type ContactSort = { field: ContactSortField; direction: SortDirection };

export type ContactFilter = {
	storeIds?: string[];
	/** Name, WhatsApp digits or tag (contains, case-insensitive). */
	search?: string;
	tab?: ContactTab;
	/** Start of the "Novos" window (required by the `new` and `active` tabs). */
	newSince?: Date;
	/** Only members of this list. */
	listId?: string;
	/** Only contacts that are NOT members of this list. */
	excludeListId?: string;
};

export type ContactCounts = {
	total: number;
	new72h: number;
	/** status active (new ones included). */
	active: number;
	consent: number;
	inactive: number;
	/** active and not new: the "Ativos" tab. */
	activeNotNew: number;
};

export type AudienceRow = Pick<Contact, "id" | "storeId" | "name" | "whatsapp">;

export interface ContactRepository {
	/** Not deleted. */
	findById(organizationId: string, id: string): Promise<Contact | null>;
	/** Not deleted contact of the store with this number. */
	findByWhatsapp(
		organizationId: string,
		storeId: string,
		whatsapp: string,
	): Promise<Contact | null>;
	/** Not deleted contact with this number in any store (the oldest). */
	findAnyByWhatsapp(
		organizationId: string,
		whatsapp: string,
	): Promise<Contact | null>;
	findManyByWhatsapp(
		organizationId: string,
		storeId: string,
		whatsapps: string[],
	): Promise<Contact[]>;
	/** Not deleted, any order. */
	findManyByIds(organizationId: string, ids: string[]): Promise<Contact[]>;
	list(
		organizationId: string,
		filter: ContactFilter,
		sort: ContactSort,
		page: Page,
	): Promise<PageResult<Contact>>;
	counts(
		organizationId: string,
		query: { storeIds?: string[]; newSince: Date },
	): Promise<ContactCounts>;
	/** Active, with consent, not deleted; ordered by name. */
	audience(
		organizationId: string,
		query: { storeId?: string | null; listId?: string | null },
	): Promise<AudienceRow[]>;
	createdBetween(
		organizationId: string,
		query: { storeIds?: string[]; from: Date; to: Date },
	): Promise<Pick<Contact, "id" | "storeId" | "source" | "createdAt">[]>;
	countCreatedUntil(
		organizationId: string,
		query: { storeIds?: string[]; until: Date },
	): Promise<number>;
	countByStore(organizationId: string, storeId: string): Promise<number>;
	insert(contact: NewContact): Promise<Contact>;
	update(
		organizationId: string,
		id: string,
		patch: ContactPatch,
	): Promise<Contact>;
	/** Same patch on every listed, not deleted contact; returns how many changed. */
	updateMany(
		organizationId: string,
		ids: string[],
		patch: ContactPatch,
	): Promise<number>;
}

export const CONTACT_LIST_SORT_FIELDS = ["name", "createdAt"] as const;
export type ContactListSortField = (typeof CONTACT_LIST_SORT_FIELDS)[number];
export type ContactListSort = {
	field: ContactListSortField;
	direction: SortDirection;
};

export type ContactListFilter = { search?: string };

export interface ContactListRepository {
	/** Not archived. */
	findById(organizationId: string, id: string): Promise<ContactListView | null>;
	/** Not archived, same name ignoring case. */
	findByName(organizationId: string, name: string): Promise<ContactList | null>;
	list(
		organizationId: string,
		filter: ContactListFilter,
		sort: ContactListSort,
		page: Page,
	): Promise<PageResult<ContactListView>>;
	countActive(organizationId: string): Promise<number>;
	/** Not archived lists that have the contact. */
	listsOfContact(
		organizationId: string,
		contactId: string,
	): Promise<Pick<ContactList, "id" | "name">[]>;
	insert(list: NewContactList): Promise<ContactList>;
	update(
		organizationId: string,
		id: string,
		patch: ContactListPatch,
	): Promise<ContactList>;
	/** Ignores contacts already in the list; returns how many were added. */
	addMembers(
		organizationId: string,
		listId: string,
		contactIds: string[],
		at: Date,
	): Promise<number>;
	removeMember(
		organizationId: string,
		listId: string,
		contactId: string,
	): Promise<boolean>;
}

export type CrmRepositories = {
	contacts: ContactRepository;
	lists: ContactListRepository;
};

export interface UnitOfWork {
	readonly repos: CrmRepositories;
	run<T>(work: (repos: CrmRepositories) => Promise<T>): Promise<T>;
}

/** Payloads carry ids and counts, never names or numbers. */
export type CrmEvents = {
	"contact.registered": {
		contactId: string;
		storeId: string;
		source: ContactSource;
	};
	"contact.updated": { contactId: string; fields: string[] };
	"contact.status_changed": {
		contactId: string;
		from: ContactStatus;
		to: ContactStatus;
	};
	"contact.deleted": { contactId: string };
	"contact.imported": {
		storeId: string;
		imported: number;
		updated: number;
		skipped: number;
	};
	"contact_list.created": { listId: string; members: number };
	"contact_list.updated": { listId: string; fields: string[] };
	"contact_list.archived": { listId: string };
	"contact_list.members_added": { listId: string; added: number };
	"contact_list.member_removed": { listId: string; contactId: string };
};

export type CrmEventType = keyof CrmEvents;

export type EventPublisher = KernelEventPublisher<CrmEvents>;

/** What crm needs from store-network (structurally its `StoreDirectory`). */
export type StoreRef = {
	id: string;
	name: string;
	status: "active" | "inactive";
};

export interface StoreLookup {
	findStore(organizationId: string, storeId: string): Promise<StoreRef | null>;
}

/** One sheet row: header → cell value, as read from .xlsx/.xls/.csv. */
export type SheetRow = Record<string, unknown>;

export type SheetFile = { name: string; bytes: Uint8Array };

export type Sheet = { headers: string[]; rows: SheetRow[] };

export interface ContactSheetReader {
	/** First sheet: header row + data rows; throws `DomainError` when unreadable. */
	read(file: SheetFile): Promise<Sheet>;
}
