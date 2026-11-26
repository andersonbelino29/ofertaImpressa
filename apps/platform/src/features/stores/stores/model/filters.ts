import { parseAsInteger, parseAsString } from "nuqs";
import type { Query } from "@/lib/api/api-client";
import { RECORD_STATUSES, type RecordStatus } from "../../shared/model/types";

export const STORE_SORT_DEFAULT = "name:asc";
const SORT_FIELDS = ["name", "city", "createdAt"] as const;

/** Lojas list state in the URL: `?search=&status=active,inactive&company=&sort=&size=&cursor=`. */
export const storeListParams = {
	search: parseAsString.withDefault(""),
	status: parseAsString.withDefault(""),
	company: parseAsString.withDefault(""),
	sort: parseAsString.withDefault(STORE_SORT_DEFAULT),
	size: parseAsInteger.withDefault(12),
	cursor: parseAsString,
};

export type StoreListParams = {
	search: string;
	status: string;
	company: string;
	sort: string;
	size: number;
	cursor: string | null;
};

/** `active,inactive` → the known statuses only. */
export function statusesOf(value: string): RecordStatus[] {
	return value
		.split(",")
		.filter((s): s is RecordStatus =>
			(RECORD_STATUSES as readonly string[]).includes(s),
		);
}

export function normalizeSort(sort: string, fallback = STORE_SORT_DEFAULT) {
	const [field, direction] = sort.split(":");
	return (SORT_FIELDS as readonly string[]).includes(field ?? "") &&
		(direction === "asc" || direction === "desc")
		? sort
		: fallback;
}

/** URL state → `GET /v1/stores` query. */
export function storeListQuery(params: StoreListParams): Query {
	const status = statusesOf(params.status);
	return {
		search: params.search.trim() || undefined,
		status: status.length > 0 ? status.join(",") : undefined,
		companyId: params.company || undefined,
		sort: normalizeSort(params.sort),
		limit: params.size,
		cursor: params.cursor ?? undefined,
	};
}

/** Same filters for the CSV export (no paging). */
export function storeExportQuery(params: StoreListParams): Query {
	const { limit: _limit, cursor: _cursor, ...rest } = storeListQuery(params);
	return rest;
}

export const storeHref = (id: string) => `/stores/${id}` as const;
export const storeEditHref = (id: string) => `/stores/${id}/edit` as const;
