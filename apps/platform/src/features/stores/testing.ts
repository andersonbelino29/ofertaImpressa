import type { Company } from "./companies/model/types";
import type { CnpjLookup } from "./shared/model/types";
import type { Store } from "./stores/model/types";

/** A valid numeric CNPJ (check digits ok). */
export const CNPJ = "11222333000181";

/** `/v1/me` with the store/company permissions of an owner and a member. */
export const STORE_ME = {
	owner: {
		kind: "user",
		organizationId: "org-1",
		role: "owner",
		permissions: {
			store: ["create", "read", "update", "delete"],
			company: ["create", "read", "update", "delete"],
		},
		user: { id: "u-1", name: "Owner", email: "owner@acme.com", image: null },
	},
	member: {
		kind: "user",
		organizationId: "org-1",
		role: "member",
		permissions: { store: ["read"], company: ["read"] },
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

export function storeFixture(overrides: Partial<Store> = {}): Store {
	return {
		id: "s-1",
		companyId: "c-1",
		companyName: "Mercado Bom Preço",
		name: "Mercado Centro",
		legalName: "Bom Preço Comércio LTDA",
		slug: "mercado-centro",
		cnpj: CNPJ,
		phone: "4833334444",
		whatsapp: "48999991234",
		zipCode: "88010000",
		street: "Rua Felipe Schmidt",
		number: "100",
		complement: null,
		neighborhood: "Centro",
		city: "Florianópolis",
		state: "SC",
		logoUrl: null,
		primaryColor: "#078738",
		secondaryColor: "#0bb34b",
		openingHours: [
			{ weekday: 0, open: true, from: "08:00", to: "20:00" },
			{ weekday: 6, open: false, from: "08:00", to: "12:00" },
		],
		timezone: "America/Sao_Paulo",
		status: "active",
		createdAt: "2026-01-10T12:00:00.000Z",
		updatedAt: "2026-02-10T12:00:00.000Z",
		...overrides,
	};
}

export function companyFixture(overrides: Partial<Company> = {}): Company {
	return {
		id: "c-1",
		legalName: "Bom Preço Comércio LTDA",
		tradeName: "Mercado Bom Preço",
		cnpj: CNPJ,
		email: "contato@bompreco.com.br",
		whatsapp: "48999991234",
		phone: null,
		zipCode: "88010000",
		street: "Rua Felipe Schmidt",
		number: "100",
		complement: null,
		neighborhood: "Centro",
		city: "Florianópolis",
		state: "SC",
		status: "active",
		storeCount: 2,
		createdAt: "2026-01-10T12:00:00.000Z",
		updatedAt: "2026-02-10T12:00:00.000Z",
		...overrides,
	};
}

export function cnpjLookupFixture(
	overrides: Partial<CnpjLookup> = {},
): CnpjLookup {
	return {
		cnpj: CNPJ,
		legalName: "Atacadão Sul LTDA",
		tradeName: "Atacadão Sul",
		email: "fiscal@atacadaosul.com.br",
		phone: "4832221100",
		zipCode: "88015200",
		street: "Avenida Mauro Ramos",
		number: "500",
		complement: "Sala 2",
		neighborhood: "Centro",
		city: "Florianópolis",
		state: "sc",
		...overrides,
	};
}
