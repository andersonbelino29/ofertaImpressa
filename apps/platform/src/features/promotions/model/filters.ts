import { PROMOTION_STATUSES } from "@offer-hub/promotions";
import { parseAsInteger, parseAsString, parseAsStringLiteral } from "nuqs";
import { ALL_STORES } from "@/features/shell/stores/store-options";
import type { Query } from "@/lib/api/api-client";
import type { PromotionStatus } from "./types";

export const PROMOTION_SORT_DEFAULT = "createdAt:desc";

export const PROMOTION_SORTS = [
	"createdAt:desc",
	"createdAt:asc",
	"name:asc",
	"name:desc",
	"startsOn:asc",
	"startsOn:desc",
] as const;

/** Filters, tab and page in the URL (`?tab=scheduled&store=…&search=`). */
export const promotionListParams = {
	tab: parseAsStringLiteral(PROMOTION_STATUSES).withDefault("active"),
	store: parseAsString.withDefault(ALL_STORES),
	search: parseAsString.withDefault(""),
	sort: parseAsStringLiteral(PROMOTION_SORTS).withDefault(
		PROMOTION_SORT_DEFAULT,
	),
	size: parseAsInteger.withDefault(12),
	cursor: parseAsString,
};

export type PromotionListParams = {
	tab: PromotionStatus;
	store: string;
	search: string;
	sort: string;
	size: number;
	cursor: string | null;
};

/** URL state → `GET /v1/promotions` query. */
export function promotionListQuery(params: PromotionListParams): Query {
	return {
		tab: params.tab,
		storeId:
			params.store && params.store !== ALL_STORES ? params.store : undefined,
		search: params.search.trim() || undefined,
		sort: params.sort,
		limit: params.size,
		cursor: params.cursor ?? undefined,
	};
}

/** Store filter → `GET /v1/promotions/summary` query. */
export function summaryQuery(store: string): Query {
	return { storeId: store && store !== ALL_STORES ? store : undefined };
}
