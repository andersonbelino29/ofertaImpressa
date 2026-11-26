import { json, list, ok } from "@/testing/fetch-mock";
import type { Kiosk, LayoutView } from "./model/types";

/** `/v1/me` of an owner and of a member, with the kiosk permissions. */
export const KIOSK_ME = {
	owner: {
		kind: "user",
		organizationId: "org-1",
		role: "owner",
		permissions: {
			kiosk: ["create", "read", "update", "delete"],
			store: ["read"],
		},
		user: { id: "u-1", name: "Owner", email: "owner@acme.com", image: null },
	},
	member: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: { kiosk: ["read"], store: ["read"] },
		user: { id: "u-2", name: "Member", email: "member@acme.com", image: null },
	},
} as const;

export const STORES = [
	{ id: "s-1", name: "Mercado Centro", logoUrl: null },
	{ id: "s-2", name: "Mercado Bairro", logoUrl: "https://cdn/bairro.png" },
];

export function kiosk(overrides: Partial<Kiosk> = {}): Kiosk {
	return {
		id: "k-1",
		storeId: "s-1",
		name: "Totem Entrada",
		code: null,
		status: "pending_activation",
		licensePlan: null,
		paymentMethod: null,
		activatedAt: null,
		printerModel: "Epson TM-T20X",
		screenInches: 15.6,
		orientation: "vertical",
		paperWidth: 80,
		lastSeenAt: null,
		createdAt: "2026-11-01T12:00:00.000Z",
		updatedAt: "2026-11-01T12:00:00.000Z",
		...overrides,
	};
}

export function layoutView(
	overrides: Partial<LayoutView["layout"]> = {},
): LayoutView {
	return {
		storeId: "s-1",
		kioskId: null,
		layout: {
			style: "classic",
			title: "OFERTAS DO DIA",
			message: "Confira as ofertas que preparamos para você.",
			buttonLabel: "IMPRIMIR OFERTAS",
			primaryColor: "#078738",
			secondaryColor: "#0bb34b",
			logoUrl: null,
			source: "default",
			...overrides,
		},
		updatedAt: null,
	};
}

/** Routes every kiosks screen needs: the caller and the store options. */
export function baseRoutes(role: keyof typeof KIOSK_ME = "owner") {
	return {
		"GET /v1/me": () => ok(KIOSK_ME[role]),
		"GET /v1/stores": () => list(STORES),
	};
}

export { json, list, ok };
