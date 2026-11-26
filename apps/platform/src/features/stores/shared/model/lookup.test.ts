import { describe, expect, it } from "vitest";
import { cnpjLookupFixture } from "../../testing";
import { nextStatus } from "./labels";
import {
	addressFromLookup,
	identityFromLookup,
	normalizeLookupCnpj,
} from "./lookup";

describe("CNPJ lookup", () => {
	it("normalizes the typed CNPJ", () => {
		expect(normalizeLookupCnpj("")).toEqual({ kind: "empty" });
		expect(normalizeLookupCnpj("11.222")).toEqual({ kind: "invalid" });
		expect(normalizeLookupCnpj("11.222.333/0001-81")).toEqual({
			kind: "ok",
			value: "11222333000181",
		});
	});

	it("maps the result to masked form values", () => {
		const result = cnpjLookupFixture();
		expect(identityFromLookup(result)).toEqual({
			cnpj: "11.222.333/0001-81",
			legalName: "Atacadão Sul LTDA",
			tradeName: "Atacadão Sul",
			email: "fiscal@atacadaosul.com.br",
			phone: "(48) 3222-1100",
		});
		expect(addressFromLookup(result)).toEqual({
			zipCode: "88015-200",
			street: "Avenida Mauro Ramos",
			number: "500",
			complement: "Sala 2",
			neighborhood: "Centro",
			city: "Florianópolis",
			state: "SC",
		});
	});

	it("leaves missing parts out", () => {
		const empty = cnpjLookupFixture({
			legalName: null,
			tradeName: null,
			email: null,
			phone: null,
			zipCode: null,
			street: null,
			number: null,
			complement: null,
			neighborhood: null,
			city: null,
			state: null,
		});
		expect(addressFromLookup(empty)).toEqual({});
		expect(identityFromLookup(empty)).toEqual({
			cnpj: "11.222.333/0001-81",
			legalName: undefined,
			tradeName: undefined,
			email: undefined,
			phone: undefined,
		});
	});

	it("toggles the status", () => {
		expect(nextStatus("active")).toBe("inactive");
		expect(nextStatus("inactive")).toBe("active");
	});
});
