import { DomainError } from "@offer-hub/kernel";
import { z } from "zod";
import type {
	ErpCredentials,
	ErpProduct,
	ErpPromotion,
	ErpPromotionPage,
} from "../../core/erp/erp-connection";
import type { ErpClient } from "../../core/ports";

export const SYSMO_MESSAGES = {
	unavailable:
		"Não foi possível conectar ao Sysmo. Confira a URL da API e tente novamente.",
	timeout: "O Sysmo demorou para responder. Tente novamente em instantes.",
	unauthorized: "Usuário ou senha da API do Sysmo inválidos.",
	invalidResponse: "O Sysmo respondeu em um formato inesperado.",
	rejected: "O Sysmo recusou a consulta.",
} as const;

const num = z.coerce.number().catch(0);
const str = z.union([z.string(), z.number()]).transform(String);

const promotionSchema = z.object({
	codigoPromocao: str,
	descricao: z.string().nullish(),
	dataInicioVigencia: z.string(),
	dataFinalVigencia: z.string(),
	listaEmpresas: z.array(str).nullish(),
	listaItens: z
		.array(
			z.object({
				codigoProduto: str,
				listaItensEmpresa: z
					.array(
						z.object({
							codigoEmpresa: str,
							valorPrecoBase: num,
							valorPrecoPromocional: num,
							percentualDesconto: num,
							listaItemEmpresaFaixaPack: z
								.array(z.object({ valorPrecoPromocional: num }))
								.nullish(),
						}),
					)
					.nullish(),
			}),
		)
		.nullish(),
});

const promotionPageSchema = z.object({
	total_paginas: num.optional(),
	dados: z.array(promotionSchema).nullish(),
});

const named = z.object({ descricao: z.string().nullish() }).nullish();

const productSchema = z.object({
	codigo: str.nullish(),
	descricao: z.string().nullish(),
	descricao_completa: z.string().nullish(),
	descricao_reduzida: z.string().nullish(),
	unidade_venda: z.object({ codigo: z.string().nullish() }).nullish(),
	estrutura_mercadologica: z
		.object({
			niveis: z.object({ departamento: named }).nullish(),
		})
		.nullish(),
	gtins: z
		.object({
			resumido: z.array(z.string()).nullish(),
			completo: z
				.array(z.object({ gtin: z.string(), principal: z.string().nullish() }))
				.nullish(),
		})
		.nullish(),
});

const sysmoErrorSchema = z.object({
	codigo: z.string().nullish(),
	mensagem: z.string().nullish(),
});

/** The readable part of a Sysmo error (`ERROR: …` line), else the whole text. */
export function sysmoReason(message: string | null | undefined): string {
	const text = String(message ?? "");
	const error = /ERROR:\s*([^\n]+)/.exec(text)?.[1]?.trim();
	return (error || text.replace(/<[^>]+>/g, "").trim()).slice(0, 300);
}

function erpError(code: string, message: string, status = 502) {
	return new DomainError(code, message, { status, fix: message });
}

export function toErpPromotion(
	raw: z.infer<typeof promotionSchema>,
): ErpPromotion {
	return {
		code: raw.codigoPromocao,
		name: raw.descricao?.trim() ?? "",
		startsOn: raw.dataInicioVigencia.slice(0, 10),
		endsOn: raw.dataFinalVigencia.slice(0, 10),
		storeCodes: raw.listaEmpresas ?? [],
		items: (raw.listaItens ?? []).map((item) => ({
			productCode: item.codigoProduto,
			prices: (item.listaItensEmpresa ?? []).map((price) => ({
				storeCode: price.codigoEmpresa,
				basePrice: price.valorPrecoBase,
				promoPrice: price.valorPrecoPromocional,
				discountPercent: price.percentualDesconto,
				packPrice:
					price.listaItemEmpresaFaixaPack?.[0]?.valorPrecoPromocional ?? null,
			})),
		})),
	};
}

export function toErpProduct(
	code: string,
	raw: z.infer<typeof productSchema>,
): ErpProduct | null {
	const description = (
		raw.descricao_completa ||
		raw.descricao ||
		raw.descricao_reduzida ||
		""
	).trim();
	if (!description) return null;
	const gtins = raw.gtins;
	return {
		code,
		description,
		unit: raw.unidade_venda?.codigo?.trim() || "UN",
		department:
			raw.estrutura_mercadologica?.niveis?.departamento?.descricao?.trim() ||
			null,
		gtin:
			gtins?.completo?.find((g) => g.principal === "S")?.gtin ??
			gtins?.resumido?.[0] ??
			null,
	};
}

export type SysmoClientOptions = {
	fetch?: typeof fetch;
	/** Per call, in ms. */
	timeoutMs?: number;
};

/**
 * Sysmo HubIntegrações (`<baseUrl>/<servico>.<metodo>`, POST JSON, Basic
 * auth). The base URL is the `…/sysmo-integrador-api/api/integradorService`.
 */
export function createSysmoClient(options: SysmoClientOptions = {}): ErpClient {
	const doFetch = options.fetch ?? fetch;
	const timeoutMs = options.timeoutMs ?? 30_000;

	async function call(
		credentials: ErpCredentials,
		method: string,
		body: Record<string, unknown>,
	): Promise<{ status: number; json: unknown }> {
		const auth = Buffer.from(
			`${credentials.username}:${credentials.password}`,
		).toString("base64");
		let response: Response;
		try {
			response = await doFetch(`${credentials.baseUrl}/${method}`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					accept: "application/json",
					authorization: `Basic ${auth}`,
				},
				body: JSON.stringify({ ...body, partner_key: credentials.partnerKey }),
				signal: AbortSignal.timeout(timeoutMs),
			});
		} catch (error) {
			const timedOut =
				error instanceof Error &&
				(error.name === "TimeoutError" || error.name === "AbortError");
			throw timedOut
				? erpError("erp_timeout", SYSMO_MESSAGES.timeout, 504)
				: erpError("erp_unavailable", SYSMO_MESSAGES.unavailable);
		}
		const text = await response.text();
		let json: unknown = null;
		try {
			json = text ? JSON.parse(text) : null;
		} catch {
			json = null;
		}
		if (response.status === 401 || response.status === 403)
			throw erpError("erp_unauthorized", SYSMO_MESSAGES.unauthorized, 422);
		if (response.status === 404 && json === null)
			throw erpError("erp_unavailable", SYSMO_MESSAGES.unavailable);
		if (!response.ok && response.status !== 404) {
			const parsed = sysmoErrorSchema.safeParse(json);
			const reason = parsed.success ? sysmoReason(parsed.data.mensagem) : "";
			throw erpError(
				"erp_rejected",
				reason
					? `${SYSMO_MESSAGES.rejected} ${reason}`
					: SYSMO_MESSAGES.rejected,
			);
		}
		return { status: response.status, json };
	}

	const invalid = () =>
		erpError("erp_invalid_response", SYSMO_MESSAGES.invalidResponse);

	return {
		async ping(credentials) {
			await call(credentials, "hubprodutos.status_sumarizacao", {});
		},

		async listPromotions(credentials, query) {
			const { json, status } = await call(
				credentials,
				"hubpromocao.listar_promocoes",
				{
					pagina: query.page,
					tamanho_pagina: query.pageSize,
					data_inicial: query.from,
					data_final: query.to,
				},
			);
			if (status === 204 || status === 404 || json === null)
				return { promotions: [], totalPages: 0 };
			const parsed = promotionPageSchema.safeParse(json);
			if (!parsed.success) throw invalid();
			const page: ErpPromotionPage = {
				promotions: (parsed.data.dados ?? []).map(toErpPromotion),
				totalPages: parsed.data.total_paginas ?? 1,
			};
			return page;
		},

		async getProduct(credentials, code, storeCode) {
			const { json, status } = await call(
				credentials,
				"hubprodutos.consultar_produto",
				{ produto: code, empresa: storeCode, somente_precos: "N" },
			);
			if (status === 204 || status === 404 || json === null) return null;
			const parsed = productSchema.safeParse(json);
			if (!parsed.success) throw invalid();
			return toErpProduct(code, parsed.data);
		},
	};
}
