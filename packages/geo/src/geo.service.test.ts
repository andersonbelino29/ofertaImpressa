import { beforeEach, describe, expect, it } from "bun:test";
import { GeoService } from "./geo.service";
import { FakeAddressLookup } from "./testing";

let t: { geo: GeoService; addresses: FakeAddressLookup };
const PAULISTA = {
	zipCode: "01310100",
	street: "Avenida Paulista",
	complement: null,
	neighborhood: "Bela Vista",
	city: "São Paulo",
	state: "SP" as const,
};

beforeEach(() => {
	const addresses = new FakeAddressLookup();
	t = { geo: new GeoService({ addresses }), addresses };
	t.addresses.addresses.set("01310100", PAULISTA);
});

describe("GeoService.lookupZipCode", () => {
	it("finds the address of a masked CEP", async () => {
		expect(await t.geo.lookupZipCode("01310-100")).toEqual(PAULISTA);
	});

	it("invalid_input for a malformed CEP", async () => {
		await expect(t.geo.lookupZipCode("123")).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ path: "cep", message: "Invalid CEP", code: "invalid" }],
		});
	});

	it("not_found when the CEP doesn't exist", async () => {
		await expect(t.geo.lookupZipCode("99999999")).rejects.toMatchObject({
			code: "not_found",
			status: 404,
		});
	});
});
