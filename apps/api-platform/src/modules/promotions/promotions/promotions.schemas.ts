import {
	csvUuidQuery,
	pageQuerySchema,
	sortQuery,
	textQuery,
} from "@offer-hub/http";
import {
	PROMOTION_CATEGORIES,
	PROMOTION_SORT_FIELDS,
	PROMOTION_SOURCES,
	PROMOTION_STATUSES,
	type PromotionFilter,
	type PromotionItem,
	type PromotionListView,
	type PromotionView,
} from "@offer-hub/promotions";
import { z } from "zod";

export const idParamsSchema = z.object({ id: z.uuid() });

export const promotionSort = sortQuery(PROMOTION_SORT_FIELDS, "createdAt:desc");

export const promotionListQuerySchema = pageQuerySchema.extend({
	tab: z
		.enum(PROMOTION_STATUSES)
		.optional()
		.describe(
			"Pendentes, Ativas, Programadas or Inativas, on today's Brasília date",
		),
	storeId: csvUuidQuery,
	search: textQuery().describe("Name (contains, case-insensitive)"),
	sort: promotionSort.schema,
});

export const promotionSummaryQuerySchema = z.object({ storeId: csvUuidQuery });

export function promotionFilterOf(
	query: z.infer<typeof promotionListQuerySchema>,
): PromotionFilter {
	return {
		tab: query.tab,
		storeIds: query.storeId,
		search: query.search || undefined,
	};
}

export const promotionItemSchema = z
	.object({
		position: z.number().int(),
		sku: z.string().nullable(),
		originalDescription: z.string().nullable().describe("Original ERP"),
		description: z.string().describe("Descrição OfertaHub"),
		category: z.enum(PROMOTION_CATEGORIES),
		priceCents: z.number().int(),
		unit: z.string(),
	})
	.meta({ id: "PromotionItem" });

export const promotionListItemSchema = z
	.object({
		id: z.uuid(),
		storeId: z.uuid(),
		store: z.object({ id: z.uuid(), name: z.string() }).nullable(),
		groupId: z.uuid().describe("Same for the copies published together"),
		name: z.string(),
		startsOn: z.iso.date(),
		endsOn: z.iso.date(),
		enabled: z.boolean(),
		disabledAt: z.iso.datetime().nullable(),
		source: z.enum(PROMOTION_SOURCES),
		externalCode: z.string().nullable(),
		approval: z.enum(["pending", "approved"]),
		status: z.enum(PROMOTION_STATUSES),
		itemCount: z.number().int(),
		createdAt: z.iso.datetime().describe("Publicada em"),
		updatedAt: z.iso.datetime(),
	})
	.meta({ id: "PromotionListItem" });

export const promotionSchema = promotionListItemSchema
	.extend({ items: z.array(promotionItemSchema) })
	.meta({ id: "Promotion" });

export const promotionsSummarySchema = z
	.object({
		pending: z.number().int(),
		active: z.number().int(),
		scheduled: z.number().int(),
		inactive: z.number().int(),
		activeItems: z.number().int().describe("Items of the active promotions"),
	})
	.meta({ id: "PromotionsSummary" });

export const publishResultSchema = z
	.object({
		promotions: z.array(promotionSchema),
		message: z
			.string()
			.describe("Promoção publicada com sucesso em N loja(s)."),
	})
	.meta({ id: "PromotionPublishResult" });

export const saveResultSchema = z
	.object({
		promotion: promotionSchema,
		stores: z.number().int(),
		message: z
			.string()
			.describe("Oferta salva em N loja(s). A oferta original é mantida."),
	})
	.meta({ id: "PromotionSaveResult" });

const toItem = (item: PromotionItem): z.infer<typeof promotionItemSchema> => ({
	position: item.position,
	sku: item.sku,
	originalDescription: item.originalDescription,
	description: item.description,
	category: item.category,
	priceCents: item.priceCents,
	unit: item.unit,
});

export function toPromotionListItemResponse(
	promotion: PromotionListView,
): z.infer<typeof promotionListItemSchema> {
	return {
		id: promotion.id,
		storeId: promotion.storeId,
		store: promotion.store,
		groupId: promotion.groupId,
		name: promotion.name,
		startsOn: promotion.startsOn,
		endsOn: promotion.endsOn,
		enabled: promotion.enabled,
		disabledAt: promotion.disabledAt?.toISOString() ?? null,
		source: promotion.source,
		externalCode: promotion.externalCode,
		approval: promotion.approval,
		status: promotion.status,
		itemCount: promotion.itemCount,
		createdAt: promotion.createdAt.toISOString(),
		updatedAt: promotion.updatedAt.toISOString(),
	};
}

export function toPromotionResponse(
	promotion: PromotionView,
): z.infer<typeof promotionSchema> {
	return {
		...toPromotionListItemResponse({
			...promotion,
			itemCount: promotion.items.length,
		}),
		items: promotion.items.map(toItem),
	};
}
