import { CONTACT_TABS, type ContactTab } from "@offer-hub/crm";
import { parseAsInteger, parseAsString, parseAsStringLiteral } from "nuqs";
import { ALL_STORES } from "@/features/shell/stores/store-options";
import type { Query } from "@/lib/api/api-client";

export const CONTACT_SORT_DEFAULT = "createdAt:desc";
export const CONTACT_SORT_FIELDS = ["createdAt", "name"] as const;

/** Contatos list state in the URL: `?tab=new&store=…&search=&sort=&size=&cursor=&contact=`. */
export const contactListParams = {
	tab: parseAsStringLiteral(CONTACT_TABS).withDefault("all"),
	store: parseAsString.withDefault(ALL_STORES),
	search: parseAsString.withDefault(""),
	sort: parseAsString.withDefault(CONTACT_SORT_DEFAULT),
	size: parseAsInteger.withDefault(12),
	cursor: parseAsString,
};

export type ContactListParams = {
	tab: ContactTab;
	store: string;
	search: string;
	sort: string;
	size: number;
	cursor: string | null;
};

/** The store filter as the API wants it (`storeId`), none for "Todas as lojas". */
export function storeIdsOf(store: string): string[] | undefined {
	return store && store !== ALL_STORES ? [store] : undefined;
}

export function normalizeSort(sort: string) {
	const [field, direction] = sort.split(":");
	return (CONTACT_SORT_FIELDS as readonly string[]).includes(field ?? "") &&
		(direction === "asc" || direction === "desc")
		? sort
		: CONTACT_SORT_DEFAULT;
}

/** URL state → `GET /v1/contacts` query. */
export function contactListQuery(params: ContactListParams): Query {
	return {
		tab: params.tab === "all" ? undefined : params.tab,
		storeId: storeIdsOf(params.store),
		search: params.search.trim() || undefined,
		sort: normalizeSort(params.sort),
		limit: params.size,
		cursor: params.cursor ?? undefined,
	};
}

/** Same filters for the CSV export (no paging). */
export function contactExportQuery(params: ContactListParams): Query {
	const { limit: _limit, cursor: _cursor, ...rest } = contactListQuery(params);
	return rest;
}

export const contactHref = (id: string) => `/contacts/${id}` as const;
