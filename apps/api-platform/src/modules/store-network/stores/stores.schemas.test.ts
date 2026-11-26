import { describe, expect, it } from "bun:test";
import {
	DEFAULT_OPENING_HOURS,
	type StoreView,
} from "@offer-hub/store-network";
import {
	STORE_CSV_HEADER,
	storeFilterOf,
	toStoreCsvRow,
	toStoreResponse,
} from "./stores.schemas";

const store: StoreView = {
	id: "s",
	organizationId: "o",
	companyId: "c",
	companyName: "Empresa",
	name: "Loja",
	legalName: "Loja Ltda",
	slug: "loja",
	cnpj: null,
	phone: null,
	whatsapp: "48999991234",
	zipCode: null,
	street: null,
	number: null,
	complement: null,
	neighborhood: null,
	city: "Itajaí",
	state: "SC",
	logoUrl: null,
	primaryColor: "#078738",
	secondaryColor: "#0bb34b",
	openingHours: DEFAULT_OPENING_HOURS,
	timezone: "America/Sao_Paulo",
	status: "inactive",
	createdAt: new Date("2026-10-01T00:00:00Z"),
	updatedAt: new Date("2026-10-02T00:00:00Z"),
};

describe("stores schemas", () => {
	it("maps the query to the filter", () => {
		expect(
			storeFilterOf({ search: "", status: ["active"], companyId: ["c"] }),
		).toEqual({
			search: undefined,
			status: ["active"],
			companyIds: ["c"],
		});
	});

	it("serializes the store and its CSV row", () => {
		expect(toStoreResponse(store)).toMatchObject({
			id: "s",
			companyName: "Empresa",
			createdAt: "2026-10-01T00:00:00.000Z",
		});
		const row = toStoreCsvRow(store);
		expect(row).toHaveLength(STORE_CSV_HEADER.length);
		expect(row.at(-1)).toBe("Inativa");
	});
});
