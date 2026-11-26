import { describe, expect, it } from "bun:test";
import { createGeo } from "./create-geo";

describe("createGeo", () => {
	it("builds the CEP and CNPJ lookups (no network on build)", () => {
		const geo = createGeo();
		expect(typeof geo.addresses.byZipCode).toBe("function");
		expect(typeof geo.companies.byCnpj).toBe("function");
	});
});
