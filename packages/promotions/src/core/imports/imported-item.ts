import type { PromotionCategory } from "../catalog/categories";

/** An item read from a spreadsheet or an ERP report, before publishing. */
export type ImportedItem = {
	sku: string | null;
	originalDescription: string;
	description: string;
	category: PromotionCategory;
	priceCents: number;
	unit: string;
};
