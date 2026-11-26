import { describe, expect, it } from "bun:test";
import { createBrasilApiCompanyLookup } from "./brasilapi-company-lookup";

const body = {
	cnpj: "11222333000181",
	razao_social: "MERCADO SAO JOAO LTDA",
	nome_fantasia: "SUPER SAO JOAO",
	email: "CONTATO@SAOJOAO.COM.BR",
	ddd_telefone_1: "4833334444",
	cep: "88010000",
	logradouro: "RUA FELIPE SCHMIDT",
	numero: "100",
	complemento: "",
	bairro: "CENTRO",
	municipio: "FLORIANOPOLIS",
	uf: "SC",
};

const answer = (response: Response | Error) => {
	const urls: string[] = [];
	const fetch = async (url: string) => {
		urls.push(url);
		if (response instanceof Error) throw response;
		return response;
	};
	return { fetch, urls };
};

describe("createBrasilApiCompanyLookup", () => {
	it("maps the Receita data (Title Case, digits, nulls)", async () => {
		const { fetch, urls } = answer(Response.json(body));
		const lookup = createBrasilApiCompanyLookup({ fetch, baseUrl: "http://x" });
		expect(await lookup.byCnpj("11222333000181")).toEqual({
			ok: true,
			company: {
				cnpj: "11222333000181",
				legalName: "Mercado Sao Joao LTDA",
				tradeName: "Super Sao Joao",
				email: "contato@saojoao.com.br",
				phone: "4833334444",
				zipCode: "88010000",
				street: "Rua Felipe Schmidt",
				number: "100",
				complement: null,
				neighborhood: "Centro",
				city: "Florianopolis",
				state: "SC",
			},
		});
		expect(urls).toEqual(["http://x/11222333000181"]);
	});

	it("uses the legal name when there is no trade name and tolerates missing fields", async () => {
		const { fetch } = answer(
			Response.json({
				cnpj: "x",
				razao_social: "ACME ME",
				nome_fantasia: "",
				uf: "ZZ",
			}),
		);
		const result = await createBrasilApiCompanyLookup({ fetch }).byCnpj(
			"11222333000181",
		);
		expect(result).toMatchObject({
			ok: true,
			company: {
				legalName: "Acme ME",
				tradeName: "Acme ME",
				email: null,
				phone: null,
				zipCode: null,
				street: null,
				city: null,
				state: null,
			},
		});
	});

	it.each([
		[new Response("{}", { status: 404 }), "not_found"],
		[new Response("{}", { status: 500 }), "error"],
		[Response.json({ unexpected: true }), "error"],
		[new Error("network"), "unavailable"],
	] as const)("answers why it failed (%#)", async (response, reason) => {
		const { fetch } = answer(response);
		expect(await createBrasilApiCompanyLookup({ fetch }).byCnpj("1")).toEqual({
			ok: false,
			reason,
		});
	});
});
