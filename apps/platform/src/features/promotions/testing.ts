import type { Promotion, PromotionListItem } from "./model/types";

export const STORE_A = "0190a000-0000-7000-8000-0000000000a1";
export const STORE_B = "0190a000-0000-7000-8000-0000000000b2";
export const PROMO_ID = "0190a000-0000-7000-8000-000000000101";

export const STORES = [
	{ id: STORE_A, name: "Centro" },
	{ id: STORE_B, name: "Bairro" },
];

const crud = ["create", "read", "update", "delete"];

/** `/v1/me` with promotion permissions. */
export const PROMO_ME = {
	owner: {
		kind: "user",
		organizationId: "org-1",
		role: "owner",
		permissions: { promotion: crud, store: ["read"] },
		user: { id: "u-1", name: "Owner", email: "owner@acme.com", image: null },
	},
	member: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: { promotion: ["create", "read", "update"], store: ["read"] },
		user: { id: "u-2", name: "Member", email: "m@acme.com", image: null },
	},
	none: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: {},
		user: { id: "u-3", name: "Nobody", email: "x@acme.com", image: null },
	},
};

export function listItem(
	overrides: Partial<PromotionListItem> = {},
): PromotionListItem {
	return {
		id: PROMO_ID,
		storeId: STORE_A,
		store: { id: STORE_A, name: "Centro" },
		groupId: "0190a000-0000-7000-8000-000000000201",
		name: "Fim de semana",
		startsOn: "2026-09-16",
		endsOn: "2026-09-18",
		enabled: true,
		disabledAt: null,
		source: "manual",
		externalCode: null,
		approval: "approved",
		status: "active",
		itemCount: 2,
		createdAt: "2026-09-15T13:05:09.000Z",
		updatedAt: "2026-09-15T13:05:09.000Z",
		...overrides,
	};
}

export function promotion(overrides: Partial<Promotion> = {}): Promotion {
	return {
		...listItem(),
		items: [
			{
				position: 0,
				sku: "1001",
				originalDescription: "PIC BOV RESF KG",
				description: "Picanha Bovina Resfriada",
				category: "acougue",
				priceCents: 7990,
				unit: "KG",
			},
			{
				position: 1,
				sku: "1002",
				originalDescription: "CERV HEIN LN 330ML",
				description: "Cerveja Heineken Long Neck 330ml",
				category: "bebidas",
				priceCents: 599,
				unit: "UN",
			},
		],
		...overrides,
	};
}
