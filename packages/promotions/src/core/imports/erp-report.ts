import { isIsoDate } from "@offer-hub/kernel";
import { categoryFromText } from "../catalog/categories";
import type { ImportedItem } from "./imported-item";
import { parsePriceCents } from "./price";

/** What the report reader (AI) returns for each "PROMOÇÃO:" block. */
export type RawReportPromotion = {
	name: string;
	startDate: string;
	endDate: string;
	items: {
		sku?: string | null;
		originalDescription?: string | null;
		displayDescription?: string | null;
		category?: string | null;
		/** Reais (decimal), "PREÇO DE VENDA / Promoção". */
		price?: number | string | null;
		unit?: string | null;
	}[];
};

export type ImportedPromotion = {
	name: string;
	/** `YYYY-MM-DD`, or `""` when the report had no valid date. */
	startsOn: string;
	endsOn: string;
	items: ImportedItem[];
};

/**
 * Promotion name of a report header: without the leading code
 * (`"1964 - PADARIA 16/09/2026"` → `"PADARIA 16/09"`), dates shortened to
 * `dd/mm`.
 */
export function cleanPromotionName(value: string | null | undefined): string {
	return String(value ?? "")
		.replace(/^\s*\d+\s*-\s*/, "")
		.replace(/\b(\d{2}\/\d{2})\/\d{4}\b/g, "$1")
		.replace(/\s+/g, " ")
		.trim();
}

const text = (value: unknown) => String(value ?? "").trim();
const isoOrEmpty = (value: unknown) => {
	const date = text(value);
	return isIsoDate(date) ? date : "";
};

/**
 * Rules applied to what the reader returned: clean names, categories forced
 * into the list (else Outros), units in upper case (default UN), items
 * without description or price ≤ 0 dropped, promotions without name or
 * items dropped.
 */
export function postProcessReport(
	raw: readonly RawReportPromotion[],
): ImportedPromotion[] {
	return raw
		.map((promotion) => ({
			name: cleanPromotionName(promotion.name),
			startsOn: isoOrEmpty(promotion.startDate),
			endsOn: isoOrEmpty(promotion.endDate),
			items: (promotion.items ?? [])
				.map((item): ImportedItem => {
					const originalDescription = text(item.originalDescription);
					return {
						sku: text(item.sku) || null,
						originalDescription,
						description: text(item.displayDescription) || originalDescription,
						category: categoryFromText(item.category) ?? "outros",
						priceCents: parsePriceCents(item.price),
						unit: (text(item.unit) || "UN").toUpperCase().slice(0, 10),
					};
				})
				.filter((item) => item.originalDescription && item.priceCents > 0),
		}))
		.filter((promotion) => promotion.name && promotion.items.length > 0);
}
