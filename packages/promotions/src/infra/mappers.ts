import type {
	promotionItems,
	promotions,
} from "@offer-hub/db/schema/promotions";
import type { Promotion, PromotionItem } from "../core/promotions/promotion";

type PromotionRow = typeof promotions.$inferSelect;
type ItemRow = typeof promotionItems.$inferSelect;

export function toPromotion(row: PromotionRow): Promotion {
	return {
		id: row.id,
		organizationId: row.organizationId,
		storeId: row.storeId,
		groupId: row.groupId,
		name: row.name,
		startsOn: row.startsOn,
		endsOn: row.endsOn,
		enabled: row.enabled,
		disabledAt: row.disabledAt,
		source: row.source,
		externalCode: row.externalCode,
		approval: row.approval,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	};
}

export function toPromotionItem(row: ItemRow): PromotionItem {
	return {
		position: row.position,
		sku: row.sku,
		originalDescription: row.originalDescription,
		description: row.description,
		category: row.category,
		priceCents: row.priceCents,
		unit: row.unit,
	};
}

export function toItemRows(
	organizationId: string,
	promotionId: string,
	items: PromotionItem[],
): (typeof promotionItems.$inferInsert)[] {
	return items.map((item) => ({ organizationId, promotionId, ...item }));
}
