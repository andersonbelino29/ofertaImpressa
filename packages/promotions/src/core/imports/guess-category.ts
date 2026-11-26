import type { PromotionCategory } from "../catalog/categories";
import { foldText } from "../catalog/text";

/** Keywords of the MVP (matched anywhere in the description, without accents). */
const KEYWORDS: [PromotionCategory, RegExp][] = [
	["acougue", /CARNE|BOV|FRANGO|LINGUI|SUIN|ALCATRA|FRALD|COSTELA/],
	["bebidas", /CERV|REFR|COCA|SUCO|AGUA|VINHO/],
	["padaria", /PAO|BOLO|CUCA|BROA|SALGAD|PASTEL/],
	["hortifruti", /BANANA|TOMATE|BATATA|CEBOLA|MACA|ALFACE|HORTI/],
	["limpeza", /SABAO|DETERG|LIMP|OMO/],
	[
		"frios_laticinios",
		/QUEIJO|LEITE|IOG|MARG|MANTEIGA|PRESUNTO|SALAME|NATA|REQUEI/,
	],
	["bombonieri", /CHOC|BALA|BOMB|WAFER|BISC|PACOCA|PIPOCA/],
];

/** Department guessed from the product description; Mercearia by default. */
export function guessCategory(description: string): PromotionCategory {
	const text = foldText(description).toUpperCase();
	return KEYWORDS.find(([, pattern]) => pattern.test(text))?.[0] ?? "mercearia";
}
