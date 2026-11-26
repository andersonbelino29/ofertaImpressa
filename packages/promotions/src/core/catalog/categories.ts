import { foldText } from "./text";

/** Closed list of departments, in the order the screens list them. */
export const PROMOTION_CATEGORIES = [
	"acougue",
	"bebidas",
	"hortifruti",
	"padaria",
	"mercearia",
	"limpeza",
	"frios_laticinios",
	"bombonieri",
	"outros",
] as const;
export type PromotionCategory = (typeof PROMOTION_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<PromotionCategory, string> = {
	acougue: "Açougue",
	bebidas: "Bebidas",
	hortifruti: "Hortifruti",
	padaria: "Padaria",
	mercearia: "Mercearia",
	limpeza: "Limpeza",
	frios_laticinios: "Frios e Laticínios",
	bombonieri: "Bombonieri",
	outros: "Outros",
};

/** Category of a manual item. */
export const MANUAL_ITEM_CATEGORY: PromotionCategory = "mercearia";

export function categoryLabel(category: PromotionCategory): string {
	return CATEGORY_LABELS[category];
}

const BY_KEY = new Map<string, PromotionCategory>(
	PROMOTION_CATEGORIES.flatMap((category) => [
		[foldText(category), category],
		[foldText(CATEGORY_LABELS[category]), category],
	]),
);

/**
 * The category named by a text (code or label), accent/case-insensitive:
 * `ACOUGUE`, `Açougue`, `frios e laticinios`, `frios_laticinios`… `null` when
 * it is not one of the list.
 */
export function categoryFromText(
	value: string | null | undefined,
): PromotionCategory | null {
	if (!value) return null;
	return BY_KEY.get(foldText(value).replace(/\s+/g, " ")) ?? null;
}
