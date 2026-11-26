import { afterAll, describe, expect, it } from "bun:test";
import type { Problem } from "@offer-hub/http";
import { type Body, createGeoFixture } from "./geo.fixture";

const f = await createGeoFixture();
afterAll(() => f.close());
f.addresses.addresses.set("01310100", {
	zipCode: "01310100",
	street: "Avenida Paulista",
	complement: null,
	neighborhood: "Bela Vista",
	city: "São Paulo",
	state: "SP",
});
const member = (await f.joinAs("member@acme.com", "member")).bearer;

describe("GET /v1/geo/zip/:cep", () => {
	it("returns the address for any member", async () => {
		const res = await f.call("/v1/geo/zip/01310-100", { headers: member });
		expect(res.status).toBe(200);
		expect(((await res.json()) as Body<{ city: string }>).data.city).toBe(
			"São Paulo",
		);
	});

	it("404 for an unknown CEP, 400 for a malformed one, 401 without credentials", async () => {
		const missing = await f.call("/v1/geo/zip/99999999", { headers: member });
		expect(missing.status).toBe(404);
		expect(((await missing.json()) as Problem).fix).toBeTruthy();
		expect(
			(await f.call("/v1/geo/zip/1234567x", { headers: member })).status,
		).toBe(400);
		expect((await f.call("/v1/geo/zip/01310100")).status).toBe(401);
	});
});

describe("GET /v1/geo/cnpj/:cnpj", () => {
	it("returns the public data of a CNPJ", async () => {
		f.companies.companies.set("11222333000181", {
			cnpj: "11222333000181",
			legalName: "Mercado Central Ltda",
			tradeName: "Mercado Central",
			email: null,
			phone: "4833334444",
			zipCode: "88010000",
			street: "Rua Felipe Schmidt",
			number: "100",
			complement: null,
			neighborhood: "Centro",
			city: "Florianópolis",
			state: "SC",
		});
		const res = await f.call("/v1/geo/cnpj/11.222.333%2F0001-81", {
			headers: member,
		});
		expect(res.status).toBe(200);
		expect(
			((await res.json()) as Body<{ tradeName: string }>).data.tradeName,
		).toBe("Mercado Central");
	});

	it("400 for an incomplete CNPJ, 404 unknown, 503 when the service is down", async () => {
		const short = await f.call("/v1/geo/cnpj/123", { headers: member });
		expect(short.status).toBe(400);
		expect(((await short.json()) as Problem).errors?.[0]?.message).toBe(
			"CNPJ deve conter 14 posições.",
		);
		const unknown = await f.call("/v1/geo/cnpj/45997418000153", {
			headers: member,
		});
		expect(unknown.status).toBe(404);
		expect(((await unknown.json()) as Problem).title).toBe(
			"CNPJ não encontrado na base de consulta.",
		);
		f.companies.failure = "unavailable";
		const down = await f.call("/v1/geo/cnpj/45997418000153", {
			headers: member,
		});
		expect(down.status).toBe(503);
		expect(((await down.json()) as Problem).title).toBe(
			"Serviço de consulta de CNPJ indisponível no momento.",
		);
		f.companies.failure = null;
	});
});
