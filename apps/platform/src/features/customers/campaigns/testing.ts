import type { CampaignSummary, MessageCampaign } from "./model/types";

export const STORE_A = "0190a000-0000-7000-8000-0000000000a1";
export const STORE_B = "0190a000-0000-7000-8000-0000000000b2";
export const LIST_A = "0190a000-0000-7000-8000-0000000000c1";
export const CAMPAIGN_ID = "0190a000-0000-7000-8000-000000000301";

export const STORES = [
	{ id: STORE_A, name: "Centro" },
	{ id: STORE_B, name: "Bairro" },
];

export const LISTS = [{ id: LIST_A, name: "Clientes VIP", memberCount: 12 }];

const user = { id: "u-1", name: "Owner", email: "owner@acme.com", image: null };

/** `/v1/me` with messaging permissions. */
export const MESSAGING_ME = {
	owner: {
		kind: "user",
		organizationId: "org-1",
		role: "owner",
		permissions: {
			messaging: ["read", "send", "manage"],
			store: ["read"],
			contact: ["read"],
		},
		user,
	},
	member: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: { messaging: ["read"], store: ["read"], contact: ["read"] },
		user: { ...user, id: "u-2" },
	},
	none: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: {},
		user: { ...user, id: "u-3" },
	},
};

export function campaign(
	overrides: Partial<MessageCampaign> = {},
): MessageCampaign {
	return {
		id: CAMPAIGN_ID,
		name: "Quinta da Carne",
		storeId: STORE_A,
		listId: null,
		body: "Olá [NOME]! *Quinta da Carne* no [LOJA].",
		status: "draft",
		aiGenerated: false,
		scheduledAt: null,
		sentAt: null,
		recipientsCount: 0,
		templateId: null,
		createdAt: "2026-11-10T13:00:00.000Z",
		updatedAt: "2026-11-10T13:00:00.000Z",
		...overrides,
	};
}

export const SUMMARY: CampaignSummary = {
	draft: 2,
	scheduled: 1,
	sent: 1,
	canceled: 0,
	messagesSent: 42,
};
