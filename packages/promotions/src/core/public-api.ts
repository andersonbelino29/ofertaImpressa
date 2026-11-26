import { categoryLabel } from "./catalog/categories";
import { fingerprintOf } from "./catalog/fingerprint";
import type { UnitOfWork } from "./ports";
import {
	groupByCategory,
	type PaperWidth,
	renderReceipt,
} from "./receipt/receipt";

export type PrintableItem = {
	description: string;
	/** Label: "Açougue", "Frios e Laticínios"… */
	category: string;
	priceCents: number;
	/** "KG", "UN"… */
	unit: string;
};

export type PrintableOffers = {
	/** Active promotions of the store on `date`. */
	promotions: number;
	/** Every item of them, receipt order. */
	items: PrintableItem[];
	/** Order of first appearance. */
	categories: { name: string; items: number }[];
	/** Full HTML document for the thermal printer. */
	receiptHtml: string;
	/** Changes whenever the printable content changes ("ofertas atualizadas"). */
	fingerprint: string;
};

export interface OfferCatalog {
	printableOffers(
		organizationId: string,
		storeId: string,
		date: string,
		paperWidth: PaperWidth,
	): Promise<PrintableOffers>;
	/** One entry per requested store (zeros included). */
	activeSummary(
		organizationId: string,
		storeIds: string[],
		date: string,
	): Promise<{ storeId: string; promotions: number; items: number }[]>;
	countByStore(organizationId: string, storeId: string): Promise<number>;
}

/** What kiosks, analytics and store-network ask promotions. */
export function createOfferCatalog(uow: UnitOfWork): OfferCatalog {
	const promotions = uow.repos.promotions;
	return {
		async printableOffers(organizationId, storeId, date, paperWidth) {
			const active = await promotions.activeOn(organizationId, [storeId], date);
			const listed = active.flatMap((promotion) =>
				promotion.items.map((item) => ({
					description: item.description,
					category: categoryLabel(item.category),
					priceCents: item.priceCents,
					unit: item.unit,
				})),
			);
			const groups = groupByCategory(listed);
			const items = groups.flatMap((group) => group.items);
			const receiptHtml = renderReceipt(items, { paperWidth, date });
			return {
				promotions: active.length,
				items,
				categories: groups.map((group) => ({
					name: group.category,
					items: group.items.length,
				})),
				receiptHtml,
				fingerprint: fingerprintOf(receiptHtml),
			};
		},

		async activeSummary(organizationId, storeIds, date) {
			if (storeIds.length === 0) return [];
			const active = await promotions.activeOn(organizationId, storeIds, date);
			return storeIds.map((storeId) => {
				const ofStore = active.filter((p) => p.storeId === storeId);
				return {
					storeId,
					promotions: ofStore.length,
					items: ofStore.reduce((sum, p) => sum + p.items.length, 0),
				};
			});
		},

		countByStore(organizationId, storeId) {
			return promotions.countByStore(organizationId, storeId);
		},
	};
}
