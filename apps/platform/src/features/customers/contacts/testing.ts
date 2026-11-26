import type { ContactList } from "../lists/model/types";
import type {
	Contact,
	ContactsSummary,
	ConversationMessage,
} from "./model/types";

export const STORE_ID = "0190a000-0000-7000-8000-0000000000s1";
export const OTHER_STORE_ID = "0190a000-0000-7000-8000-0000000000s2";

export const STORES = [
	{ id: STORE_ID, name: "Mercado Centro", status: "active" },
	{ id: OTHER_STORE_ID, name: "Mercado Bairro", status: "active" },
];

/** Builders for screen tests (API shapes). */
export function contactFixture(overrides: Partial<Contact> = {}): Contact {
	return {
		id: "0190a000-0000-7000-8000-0000000000c1",
		storeId: STORE_ID,
		name: "Carlos Santos",
		whatsapp: "48997761122",
		consent: true,
		consentAt: "2026-10-27T12:00:00.000Z",
		source: "kiosk",
		status: "active",
		tags: ["Bebidas"],
		notes: null,
		lastMessageAt: null,
		isNew: true,
		createdAt: "2026-10-27T12:00:00.000Z",
		updatedAt: "2026-10-27T12:00:00.000Z",
		...overrides,
	};
}

export function summaryFixture(
	overrides: Partial<ContactsSummary> = {},
): ContactsSummary {
	return {
		total: 3,
		new72h: 2,
		active: 2,
		consent: 3,
		inactive: 1,
		tabs: { all: 3, new: 2, active: 1, inactive: 1 },
		...overrides,
	};
}

export function listFixture(overrides: Partial<ContactList> = {}): ContactList {
	return {
		id: "0190a000-0000-7000-8000-0000000000l1",
		name: "Clientes do açougue",
		description: "Promoções de carne",
		memberCount: 2,
		createdAt: "2026-10-20T12:00:00.000Z",
		updatedAt: "2026-10-20T12:00:00.000Z",
		...overrides,
	};
}

export function messageFixture(
	overrides: Partial<ConversationMessage> = {},
): ConversationMessage {
	return {
		id: "0190a000-0000-7000-8000-0000000000m1",
		direction: "outbound",
		kind: "manual",
		body: "Olá Carlos!",
		status: "queued",
		aiGenerated: false,
		createdAt: "2026-10-27T15:00:00.000Z",
		...overrides,
	};
}

const crud = ["create", "read", "update", "delete"];

/** `/v1/me` of the screens' roles (crm permissions). */
export const CRM_ME = {
	owner: {
		kind: "user",
		organizationId: "org-1",
		role: "owner",
		permissions: {
			contact: crud,
			messaging: ["read", "send", "manage"],
			store: crud,
		},
		user: { id: "u-1", name: "Owner", email: "owner@acme.com", image: null },
	},
	member: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: {
			contact: ["create", "read", "update"],
			messaging: ["read"],
			store: ["read"],
		},
		user: { id: "u-2", name: "Member", email: "member@acme.com", image: null },
	},
	none: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: {},
		user: { id: "u-3", name: "Nobody", email: "x@acme.com", image: null },
	},
} as const;
