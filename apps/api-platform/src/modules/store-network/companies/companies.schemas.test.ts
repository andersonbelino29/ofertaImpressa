import { describe, expect, it } from "bun:test";
import type { CompanyView } from "@offer-hub/store-network";
import { companyFilterOf, toCompanyResponse } from "./companies.schemas";

describe("companies schemas", () => {
	it("maps the query and serializes a company", () => {
		expect(
			companyFilterOf({ limit: 20, search: "x", status: undefined } as never),
		).toEqual({
			search: "x",
			status: undefined,
		});
		const company = {
			id: "c",
			organizationId: "o",
			legalName: "A Ltda",
			tradeName: "A",
			cnpj: "11222333000181",
			email: "a@a.com",
			whatsapp: "48999991234",
			phone: null,
			zipCode: null,
			street: null,
			number: null,
			complement: null,
			neighborhood: null,
			city: null,
			state: null,
			status: "active",
			storeCount: 2,
			createdAt: new Date("2026-10-01T00:00:00Z"),
			updatedAt: new Date("2026-10-01T00:00:00Z"),
		} satisfies CompanyView;
		expect(toCompanyResponse(company)).toMatchObject({
			storeCount: 2,
			updatedAt: "2026-10-01T00:00:00.000Z",
		});
	});
});
