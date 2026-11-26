import type { TextModel } from "@offer-hub/ai";
import { z } from "zod";
import {
	CATEGORY_LABELS,
	PROMOTION_CATEGORIES,
} from "../../core/catalog/categories";
import type { DescriptionNormalizer } from "../../core/ports";

const LABELS = PROMOTION_CATEGORIES.map((c) => CATEGORY_LABELS[c]);

export const NORMALIZER_SYSTEM = `Você é o normalizador de produtos do OfertaHub, um sistema para supermercados brasileiros.

TAREFA:
1. Transforme a descrição abreviada do ERP em uma descrição clara para o consumidor brasileiro.
2. Classifique cada produto em EXATAMENTE UMA destas categorias:
${LABELS.join(", ")}.

REGRAS OBRIGATÓRIAS:
- Preserve a marca quando ela estiver evidente.
- Preserve peso, volume, quantidade e apresentação quando estiverem presentes na descrição.
- Não invente marca, peso, sabor, tamanho ou característica que não possa ser inferida com segurança.
- Expanda abreviações comuns de supermercado quando forem claras.
- Corrija acentuação e capitalização.
- Não acrescente preço.
- Não altere o SKU.
- Para carnes, remova "KG" da descrição quando KG representar apenas a unidade de venda.
- Para produtos embalados, mantenha medidas como 330ml, 800g, 1kg, 5kg.
- Use português do Brasil.
- Se a categoria atual estiver claramente errada, corrija-a.
- Responda somente no formato JSON solicitado.

EXEMPLOS:
"CERV HEIN LN 330ML" -> "Cerveja Heineken Long Neck 330ml" | Bebidas
"FRALD BOV RESF KG" -> "Fraldinha Bovina Resfriada" | Açougue
"PAO FRANCES KG" -> "Pão Francês" | Padaria
"SABAO PO OMO 800G" -> "Sabão em Pó OMO 800g" | Limpeza
"ARROZ PARB LAGUNA 1KG" -> "Arroz Parboilizado Laguna 1kg" | Mercearia`;

const outputSchema = z.object({
	items: z.array(
		z.object({
			sku: z.coerce.string(),
			displayDescription: z.string(),
			category: z.string(),
		}),
	),
});

export const NORMALIZER_JSON_SCHEMA = {
	type: "OBJECT",
	properties: {
		items: {
			type: "ARRAY",
			items: {
				type: "OBJECT",
				properties: {
					sku: { type: "STRING" },
					displayDescription: { type: "STRING" },
					category: { type: "STRING", enum: LABELS },
				},
				required: ["sku", "displayDescription", "category"],
			},
		},
	},
	required: ["items"],
};

/**
 * `DescriptionNormalizer` on a `TextModel` (Gemini): only sku, description and
 * current category are sent — never price or unit.
 */
export function createAiDescriptionNormalizer(
	model: TextModel,
): DescriptionNormalizer {
	return {
		get provider() {
			return model.provider;
		},
		get model() {
			return model.model;
		},
		isConfigured: () => model.isConfigured(),
		async normalize(items) {
			const output = await model.generateJson({
				system: NORMALIZER_SYSTEM,
				prompt: `ITENS:\n${JSON.stringify(
					items.map((item) => ({
						sku: item.sku,
						description: item.description,
						currentCategory: item.currentCategory,
					})),
				)}`,
				temperature: 0.1,
				schema: outputSchema,
				jsonSchema: NORMALIZER_JSON_SCHEMA,
			});
			return output.items.map((item) => ({
				sku: item.sku,
				description: item.displayDescription,
				category: item.category,
			}));
		},
	};
}
