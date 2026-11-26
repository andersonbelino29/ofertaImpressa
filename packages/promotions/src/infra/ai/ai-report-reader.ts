import type { TextModel } from "@offer-hub/ai";
import { z } from "zod";
import {
	CATEGORY_LABELS,
	PROMOTION_CATEGORIES,
} from "../../core/catalog/categories";
import type { RawReportPromotion } from "../../core/imports/erp-report";
import type { ReportReader } from "../../core/ports";

const LABELS = PROMOTION_CATEGORIES.map((c) => CATEGORY_LABELS[c]);

export const REPORT_PROMPT = `Você extrai relatórios de PLANEJAMENTO DE PROMOÇÕES de ERP de supermercados brasileiros.

OBJETIVO: transformar o PDF em promoções prontas para conferência no OfertaHub.

REGRAS:
- Um mesmo PDF pode conter VÁRIOS blocos iniciados por "PROMOÇÃO:". Crie uma promoção separada para cada bloco.
- No cabeçalho "PROMOÇÃO: 1964 - PADARIA 16/09/2026 MODALIDADE: DESCONTO", o nome comercial é o texto depois do número/código e hífen. Não inclua "PROMOÇÃO", código numérico nem "MODALIDADE".
- startDate vem da coluna VALIDADE/Início do primeiro produto daquele bloco.
- endDate vem da coluna VALIDADE/Fim do primeiro produto daquele bloco.
- Para cada item: sku = Código; originalDescription = Descrição exatamente como aparece no ERP.
- price = coluna PREÇO DE VENDA / Promoção (não use preço Normal, margem, estoque ou custo).
- unit: use KG quando a descrição indicar venda em KG; UN quando indicar UN; preserve PCT/CX/BDJ quando claramente indicado. Se não for possível concluir, use UN.
- displayDescription deve ser uma descrição clara para o consumidor, expandindo abreviações evidentes, corrigindo capitalização/acentos e preservando marca, sabor, peso e volume. Não invente dados.
- category deve ser exatamente uma destas: ${LABELS.join(", ")}.
- Não misture itens de blocos diferentes.
- Ignore cabeçalhos, totais e linhas administrativas.
- Datas no JSON devem ser YYYY-MM-DD.
- Preço deve ser número decimal.`;

const loose = z.union([z.string(), z.number()]).nullish();

const outputSchema = z.object({
	promotions: z.array(
		z.object({
			name: z.string(),
			startDate: z.string().nullish(),
			endDate: z.string().nullish(),
			items: z
				.array(
					z.object({
						sku: loose,
						originalDescription: z.string().nullish(),
						displayDescription: z.string().nullish(),
						category: z.string().nullish(),
						price: loose,
						unit: z.string().nullish(),
					}),
				)
				.default([]),
		}),
	),
});

export const REPORT_JSON_SCHEMA = {
	type: "OBJECT",
	properties: {
		promotions: {
			type: "ARRAY",
			items: {
				type: "OBJECT",
				properties: {
					name: { type: "STRING" },
					startDate: { type: "STRING" },
					endDate: { type: "STRING" },
					items: {
						type: "ARRAY",
						items: {
							type: "OBJECT",
							properties: {
								sku: { type: "STRING" },
								originalDescription: { type: "STRING" },
								displayDescription: { type: "STRING" },
								category: { type: "STRING", enum: LABELS },
								price: { type: "NUMBER" },
								unit: { type: "STRING" },
							},
							required: [
								"sku",
								"originalDescription",
								"displayDescription",
								"category",
								"price",
								"unit",
							],
						},
					},
				},
				required: ["name", "startDate", "endDate", "items"],
			},
		},
	},
	required: ["promotions"],
};

/** `ReportReader` on a `TextModel`: the PDF goes as an inline attachment. */
export function createAiReportReader(model: TextModel): ReportReader {
	return {
		async readReport(file) {
			const output = await model.generateJson({
				prompt: REPORT_PROMPT,
				attachments: [
					{
						mimeType: "application/pdf",
						dataBase64: Buffer.from(file.bytes).toString("base64"),
					},
				],
				temperature: 0.1,
				schema: outputSchema,
				jsonSchema: REPORT_JSON_SCHEMA,
			});
			return output.promotions.map(
				(p): RawReportPromotion => ({
					name: p.name,
					startDate: p.startDate ?? "",
					endDate: p.endDate ?? "",
					items: p.items.map((item) => ({
						...item,
						sku:
							item.sku === null || item.sku === undefined
								? null
								: String(item.sku),
					})),
				}),
			);
		},
	};
}
