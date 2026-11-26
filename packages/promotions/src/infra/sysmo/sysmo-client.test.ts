import { describe, expect, it } from "bun:test";
import { createSysmoClient, SYSMO_MESSAGES, sysmoReason } from "./sysmo-client";

const CREDENTIALS = {
	baseUrl: "https://erp.example.com/sysmo-integrador-api/api/integradorService",
	username: "user",
	password: "p@ss",
	partnerKey: "sysmo",
};

type Call = { url: string; init: RequestInit };

function fakeFetch(answer: (call: Call) => Response | Promise<Response>) {
	const calls: Call[] = [];
	const fn = (async (url: string, init: RequestInit) => {
		const call = { url: String(url), init };
		calls.push(call);
		return answer(call);
	}) as unknown as typeof fetch;
	return { fn, calls };
}

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});

const SYSMO_PROMOTION = {
	codigoPromocao: 1279,
	descricao: "FEIRINHA ECONOMIA 17.11",
	dataInicioVigencia: "2026-11-17",
	dataFinalVigencia: "2026-11-17",
	listaEmpresas: [1, 4],
	listaItens: [
		{
			codigoProduto: 4712,
			listaItensEmpresa: [
				{
					codigoEmpresa: 1,
					valorPrecoBase: 7.99,
					valorPrecoPromocional: 5.99,
					percentualDesconto: 0,
					listaItemEmpresaFaixaPack: [],
				},
				{
					codigoEmpresa: 4,
					valorPrecoBase: 6.99,
					valorPrecoPromocional: 0,
					percentualDesconto: 0,
					listaItemEmpresaFaixaPack: [{ valorPrecoPromocional: 0.01 }],
				},
			],
		},
		{ codigoProduto: "99" },
	],
};

describe("createSysmoClient.listPromotions", () => {
	it("posts the period with Basic auth and the partner key, and maps the promotions", async () => {
		const { fn, calls } = fakeFetch(() =>
			json({ pagina: 1, total_paginas: 3, dados: [SYSMO_PROMOTION] }),
		);
		const page = await createSysmoClient({ fetch: fn }).listPromotions(
			CREDENTIALS,
			{
				from: "2026-11-17",
				to: "2026-11-24",
				page: 2,
				pageSize: 100,
			},
		);

		expect(calls[0]?.url).toBe(
			`${CREDENTIALS.baseUrl}/hubpromocao.listar_promocoes`,
		);
		expect(calls[0]?.init.method).toBe("POST");
		const headers = calls[0]?.init.headers as Record<string, string>;
		expect(headers.authorization).toBe(`Basic ${btoa("user:p@ss")}`);
		expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
			pagina: 2,
			tamanho_pagina: 100,
			data_inicial: "2026-11-17",
			data_final: "2026-11-24",
			partner_key: "sysmo",
		});
		expect(page).toEqual({
			totalPages: 3,
			promotions: [
				{
					code: "1279",
					name: "FEIRINHA ECONOMIA 17.11",
					startsOn: "2026-11-17",
					endsOn: "2026-11-17",
					storeCodes: ["1", "4"],
					items: [
						{
							productCode: "4712",
							prices: [
								{
									storeCode: "1",
									basePrice: 7.99,
									promoPrice: 5.99,
									discountPercent: 0,
									packPrice: null,
								},
								{
									storeCode: "4",
									basePrice: 6.99,
									promoPrice: 0,
									discountPercent: 0,
									packPrice: 0.01,
								},
							],
						},
						{ productCode: "99", prices: [] },
					],
				},
			],
		});
	});

	it("answers an empty page for 204 and for a body without data", async () => {
		const query = {
			from: "2026-11-17",
			to: "2026-11-17",
			page: 1,
			pageSize: 10,
		};
		const empty = createSysmoClient({
			fetch: fakeFetch(() => new Response(null, { status: 204 })).fn,
		});
		expect(await empty.listPromotions(CREDENTIALS, query)).toEqual({
			promotions: [],
			totalPages: 0,
		});
		const noData = createSysmoClient({
			fetch: fakeFetch(() => json({ pagina: 1 })).fn,
		});
		expect(await noData.listPromotions(CREDENTIALS, query)).toEqual({
			promotions: [],
			totalPages: 1,
		});
	});

	it("rejects an unexpected body", async () => {
		const client = createSysmoClient({
			fetch: fakeFetch(() => json({ dados: [{ x: 1 }] })).fn,
		});
		await expect(
			client.listPromotions(CREDENTIALS, {
				from: "a",
				to: "b",
				page: 1,
				pageSize: 1,
			}),
		).rejects.toMatchObject({ code: "erp_invalid_response", status: 502 });
	});
});

describe("createSysmoClient errors", () => {
	const ping = (
		answer: () => Response | Promise<Response>,
		timeoutMs?: number,
	) =>
		createSysmoClient({ fetch: fakeFetch(answer).fn, timeoutMs }).ping(
			CREDENTIALS,
		);

	it("accepts 2xx on ping", async () => {
		await expect(
			ping(() => new Response(null, { status: 204 })),
		).resolves.toBeUndefined();
	});

	it("maps 401 to invalid credentials", async () => {
		await expect(
			ping(() => json({ codigo: "AUTENTICACAO_SISTEMA_INVALIDA" }, 401)),
		).rejects.toMatchObject({
			code: "erp_unauthorized",
			status: 422,
			message: SYSMO_MESSAGES.unauthorized,
		});
	});

	it("maps an HTML 404 (wrong URL) to unavailable", async () => {
		await expect(
			ping(() => new Response("<html>404</html>", { status: 404 })),
		).rejects.toMatchObject({
			code: "erp_unavailable",
			message: SYSMO_MESSAGES.unavailable,
		});
	});

	it("keeps the reason of a refused call", async () => {
		await expect(
			ping(() =>
				json(
					{
						codigo: "NAO_FOI_POSSIVEL_PROCESSAR_SUA_SOLICITACAO",
						mensagem:
							"FALHA <B>[X]</B>.\nERROR: Informe pelo menos um filtro.\n  Onde: linha 4",
					},
					400,
				),
			),
		).rejects.toMatchObject({
			code: "erp_rejected",
			status: 502,
			message: `${SYSMO_MESSAGES.rejected} Informe pelo menos um filtro.`,
		});
	});

	it("refuses without a reason when the body is not an error", async () => {
		await expect(
			ping(() => new Response("oops", { status: 500 })),
		).rejects.toMatchObject({
			code: "erp_rejected",
			message: SYSMO_MESSAGES.rejected,
		});
	});

	it("maps a network failure to unavailable", async () => {
		await expect(
			ping(() => {
				throw new TypeError("fetch failed");
			}),
		).rejects.toMatchObject({ code: "erp_unavailable" });
	});

	it("maps a timeout to 504", async () => {
		await expect(
			ping(() => {
				throw new DOMException("timed out", "TimeoutError");
			}),
		).rejects.toMatchObject({
			code: "erp_timeout",
			status: 504,
			message: SYSMO_MESSAGES.timeout,
		});
	});
});

describe("createSysmoClient.getProduct", () => {
	const get = (answer: () => Response) =>
		createSysmoClient({ fetch: fakeFetch(answer).fn }).getProduct(
			CREDENTIALS,
			"4712",
			"1",
		);

	it("posts the product and the company and maps the product", async () => {
		const { fn, calls } = fakeFetch(() =>
			json({
				descricao: "REFRIGERANTE COCA COLA 1,5L",
				descricao_reduzida: "REFR. COCA 1.5L",
				unidade_venda: { codigo: "UN" },
				estrutura_mercadologica: {
					niveis: { departamento: { descricao: " BEBIDAS " } },
				},
				gtins: {
					resumido: ["111"],
					completo: [
						{ gtin: "111", principal: "N" },
						{ gtin: "222", principal: "S" },
					],
				},
			}),
		);
		const product = await createSysmoClient({ fetch: fn }).getProduct(
			CREDENTIALS,
			"4712",
			"1",
		);
		expect(calls[0]?.url).toEndWith("/hubprodutos.consultar_produto");
		expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
			produto: "4712",
			empresa: "1",
			somente_precos: "N",
			partner_key: "sysmo",
		});
		expect(product).toEqual({
			code: "4712",
			description: "REFRIGERANTE COCA COLA 1,5L",
			unit: "UN",
			department: "BEBIDAS",
			gtin: "222",
		});
	});

	it("falls back to the short description, UN and the first gtin", async () => {
		expect(
			await get(() =>
				json({
					descricao_reduzida: "REFR. COCA",
					gtins: { resumido: ["111"] },
				}),
			),
		).toEqual({
			code: "4712",
			description: "REFR. COCA",
			unit: "UN",
			department: null,
			gtin: "111",
		});
	});

	it("answers null for a product without description or not found", async () => {
		expect(await get(() => json({ gtins: null }))).toBeNull();
		expect(await get(() => new Response(null, { status: 204 }))).toBeNull();
		expect(await get(() => json({ x: 1 }, 404))).toBeNull();
	});

	it("rejects an unexpected body", async () => {
		await expect(get(() => json({ descricao: 5 }))).rejects.toMatchObject({
			code: "erp_invalid_response",
		});
	});
});

describe("sysmoReason", () => {
	it.each([
		["the ERROR line", "X\nERROR: Falta empresa.\n  Onde: y", "Falta empresa."],
		[
			"the text without tags",
			"AUTENTICAÇÃO <b>INVÁLIDA</b>",
			"AUTENTICAÇÃO INVÁLIDA",
		],
		["nothing", null, ""],
	])("takes %s", (_, input, expected) => {
		expect(sysmoReason(input)).toBe(expected);
	});
});
