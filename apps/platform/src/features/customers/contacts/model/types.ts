import type { ContactSource, ContactStatus } from "@offer-hub/crm";

/** `GET /v1/contacts` item (API shape, ISO dates). */
export type Contact = {
	id: string;
	storeId: string;
	name: string;
	/** 11 digits, masked only on screen. */
	whatsapp: string;
	consent: boolean;
	consentAt: string | null;
	source: ContactSource;
	status: ContactStatus;
	tags: string[];
	notes: string | null;
	lastMessageAt: string | null;
	isNew: boolean;
	createdAt: string;
	updatedAt: string;
};

export type ContactsSummary = {
	total: number;
	new72h: number;
	active: number;
	consent: number;
	inactive: number;
	tabs: { all: number; new: number; active: number; inactive: number };
};

export type ContactListRef = { id: string; name: string };

export type Page<T> = { items: T[]; nextCursor: string | null };

export type ContactInputBody = {
	storeId: string;
	name: string;
	whatsapp: string;
	consent?: boolean;
	status?: ContactStatus;
	tags?: string[];
	notes?: string | null;
};

export type ContactPatchBody = Partial<Omit<ContactInputBody, "storeId">>;

export type BulkAction = "inactivate" | "delete" | "add_to_list";

export type BulkBody = {
	action: BulkAction;
	contactIds: string[];
	listId?: string;
	newListName?: string;
};

export type BulkResult = {
	action: BulkAction;
	affected: number;
	listId: string | null;
};

export type ImportResult = {
	imported: number;
	updated: number;
	skipped: { row: number; reason: string }[];
};

/** communication › conversations (simulated channel). */
export type MessageDirection = "outbound" | "inbound";
export type MessageStatus =
	| "draft"
	| "queued"
	| "sent"
	| "delivered"
	| "read"
	| "failed"
	| "received";

export type ConversationMessage = {
	id: string;
	direction: MessageDirection;
	kind: string;
	body: string;
	status: MessageStatus;
	aiGenerated: boolean;
	createdAt: string;
};

/** Free text, or an approved WhatsApp template (outside the 24h window). */
export type SendMessageInput = { body: string } | { templateId: string };

/** communication › welcome message of a store. */
export type WelcomeMessage = {
	storeId: string;
	body: string;
	isDefault: boolean;
	updatedAt: string | null;
};

/** analytics › "Conversão hoje" / "Recorrência hoje". */
export type EngagementToday = {
	interactions: number;
	yes: number;
	registered: number;
	conversionRate: number;
	recurrenceRate: number;
};
