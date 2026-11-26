import {
	categoryFromText,
	type PromotionCategory,
} from "../catalog/categories";
import { foldText } from "../catalog/text";
import type { ImportedPromotion } from "../imports/erp-report";
import { guessCategory } from "../imports/guess-category";
import type { ImportedItem } from "../imports/imported-item";
import { normalizeDescription } from "../normalization/local-normalizer";
import type {
	ErpProduct,
	ErpPromotion,
	ErpStoreCode,
	ErpStorePrice,
} from "./erp-connection";

/** A promotion read from the ERP, ready to review: its stores come with it. */
export type ErpImportedPromotion = ImportedPromotion & {
	/** ERP promotion code. */
	externalCode: string;
	/** Stores of the promotion with the same prices (from the store codes). */
	storeIds: string[];
};

const cents = (reais: number) => Math.round(reais * 100);

/**
 * Price printed for a store: the promotional price; else the regular price
 * minus the discount; else the first quantity band's price; 0 when none
 * (the item is dropped).
 */
export function erpPriceCents(price: ErpStorePrice | undefined): number {
	if (!price) return 0;
	if (price.promoPrice > 0) return cents(price.promoPrice);
	if (price.discountPercent > 0 && price.discountPercent < 100)
		return cents(price.basePrice * (1 - price.discountPercent / 100));
	if (price.packPrice && price.packPrice > 0) return cents(price.packPrice);
	return 0;
}

const DEPARTMENT_KEYWORDS: [PromotionCategory, RegExp][] = [
	["acougue", /ACOUG|CARNE|AVES|SUIN/],
	["bebidas", /BEBID|CERVEJ|VINHO|REFRIG/],
	["hortifruti", /HORTI|FLV|FRUTA|VERDUR|LEGUM/],
	["padaria", /PADAR|PANIFIC|CONFEIT/],
	["limpeza", /LIMPEZ/],
	["frios_laticinios", /FRIOS|LATIC/],
	["bombonieri", /BOMBON|DOCES|CHOCOL/],
];

/** Department of the ERP → category; by the description when unknown. */
export function erpCategory(
	department: string | null,
	description: string,
): PromotionCategory {
	const exact = categoryFromText(department);
	if (exact) return exact;
	const text = foldText(department ?? "").toUpperCase();
	const match = DEPARTMENT_KEYWORDS.find(([, pattern]) => pattern.test(text));
	return match?.[0] ?? guessCategory(description);
}

/** Item text when the ERP did not answer the product. */
export const missingProductDescription = (code: string) => `PRODUTO ${code}`;

function toItem(
	productCode: string,
	product: ErpProduct | undefined,
	priceCents: number,
): ImportedItem {
	const original =
		product?.description.trim() || missingProductDescription(productCode);
	return {
		sku: productCode,
		originalDescription: original,
		description: normalizeDescription(original) || original,
		category: erpCategory(product?.department ?? null, original),
		priceCents,
		unit: (product?.unit.trim() || "UN").toUpperCase().slice(0, 10),
	};
}

const promotionName = (promotion: ErpPromotion) => {
	const name = promotion.name.replace(/\s+/g, " ").trim().slice(0, 120);
	return name.length >= 3 ? name : `Promoção ${promotion.code}`;
};

/**
 * ERP promotions → promotions to review. Only the stores linked to a company
 * code count; stores with the same prices share one entry, stores with
 * different prices get one entry each. Items repeated keep the first; items
 * without price are dropped, and so are entries left without items.
 */
export function toErpImportedPromotions(
	promotions: readonly ErpPromotion[],
	products: ReadonlyMap<string, ErpProduct>,
	storeCodes: readonly ErpStoreCode[],
): ErpImportedPromotion[] {
	const storeOf = new Map(storeCodes.map((s) => [s.code, s.storeId]));
	const result: ErpImportedPromotion[] = [];

	for (const promotion of promotions) {
		const codes = storeCodes
			.map((s) => s.code)
			.filter((code) => promotion.storeCodes.includes(code));
		const seen = new Set<string>();
		const items = promotion.items.filter((item) => {
			if (seen.has(item.productCode)) return false;
			seen.add(item.productCode);
			return true;
		});

		const groups = new Map<
			string,
			{ storeIds: string[]; items: ImportedItem[] }
		>();
		for (const code of codes) {
			const storeItems = items
				.map((item) =>
					toItem(
						item.productCode,
						products.get(item.productCode),
						erpPriceCents(item.prices.find((p) => p.storeCode === code)),
					),
				)
				.filter((item) => item.priceCents > 0);
			if (storeItems.length === 0) continue;
			const signature = storeItems
				.map((item) => `${item.sku}:${item.priceCents}`)
				.join("|");
			const group = groups.get(signature);
			const storeId = storeOf.get(code) as string;
			if (group) group.storeIds.push(storeId);
			else groups.set(signature, { storeIds: [storeId], items: storeItems });
		}

		for (const group of groups.values())
			result.push({
				externalCode: promotion.code,
				name: promotionName(promotion),
				startsOn: promotion.startsOn,
				endsOn: promotion.endsOn,
				storeIds: group.storeIds,
				items: group.items,
			});
	}
	return result;
}

/** Products to read: each code once, with a store code that carries it. */
export function productsToRead(
	promotions: readonly ErpPromotion[],
	storeCodes: readonly ErpStoreCode[],
): Map<string, string> {
	const linked = new Set(storeCodes.map((s) => s.code));
	const wanted = new Map<string, string>();
	for (const promotion of promotions) {
		const storeCode = promotion.storeCodes.find((code) => linked.has(code));
		if (!storeCode) continue;
		for (const item of promotion.items)
			if (!wanted.has(item.productCode))
				wanted.set(item.productCode, storeCode);
	}
	return wanted;
}

/** Runs `work` over `values`, at most `limit` at a time, keeping the order. */
export async function mapLimited<T, R>(
	values: readonly T[],
	limit: number,
	work: (value: T) => Promise<R>,
): Promise<R[]> {
	const results = new Array<R>(values.length);
	let next = 0;
	const worker = async () => {
		while (next < values.length) {
			const index = next++;
			results[index] = await work(values[index] as T);
		}
	};
	await Promise.all(
		Array.from({ length: Math.min(limit, values.length) }, worker),
	);
	return results;
}
