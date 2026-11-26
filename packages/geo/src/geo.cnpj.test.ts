import { describe, expect, it } from "bun:test";
import { GeoService } from "./geo.service";
import { FakeAddressLookup, FakeCompanyLookup } from "./testing";

const record = {
	cnpj: "11222333000181",
	legalName: "Acme",
	tradeName: "Acme",
	email: null,
	phone: null,
	zipCode: null,
	street: null,
	number: null,
	complement: null,
	neighborhood: null,
	city: null,
	state: null,
};

function service(companies?: FakeCompanyLookup) {
	return new GeoService({
		addresses: new FakeAddressLookup(),
		companies,
	});
}

describe("GeoService.lookupCnpj", () => {
	it("returns the record for a CNPJ with or without mask", async () => {
		const companies = new FakeCompanyLookup();
		companies.companies.set(record.cnpj, record);
		expect(await service(companies).lookupCnpj("11.222.333/0001-81")).toEqual(
			record,
		);
	});

	it("refuses a CNPJ without 14 positions or with a wrong check digit", async () => {
		await expect(service().lookupCnpj("123")).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ message: "CNPJ deve conter 14 posições." }],
		});
		await expect(
			service().lookupCnpj("11.222.333/0001-00"),
		).rejects.toMatchObject({
			errors: [{ message: "CNPJ inválido." }],
		});
	});

	it.each([
		[null, 404, "CNPJ não encontrado na base de consulta."],
		["error", 502, "Não foi possível consultar o CNPJ agora."],
		[
			"unavailable",
			503,
			"Serviço de consulta de CNPJ indisponível no momento.",
		],
	] as const)("maps %s to %i", async (failure, status, message) => {
		const companies = new FakeCompanyLookup();
		companies.failure = failure;
		await expect(
			service(companies).lookupCnpj("11222333000181"),
		).rejects.toMatchObject({
			status,
			message,
		});
	});

	it("is unavailable when no lookup is configured", async () => {
		await expect(service().lookupCnpj("11222333000181")).rejects.toMatchObject({
			status: 503,
		});
	});
});
