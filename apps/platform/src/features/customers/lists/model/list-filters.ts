import { parseAsInteger, parseAsString } from "nuqs";
import type { Query } from "@/lib/api/api-client";

export const LIST_SORT_DEFAULT = "name:asc";
export const MEMBER_SORT_DEFAULT = "name:asc";

/** Lists in the URL: `?search=&sort=&size=&cursor=`. */
export const listListParams = {
	search: parseAsString.withDefault(""),
	sort: parseAsString.withDefault(LIST_SORT_DEFAULT),
	size: parseAsInteger.withDefault(12),
	cursor: parseAsString,
};

export type ListListParams = {
	search: string;
	sort: string;
	size: number;
	cursor: string | null;
};

/** Members of a list in the URL (same keys, other default sort). */
export const memberListParams = {
	...listListParams,
	sort: parseAsString.withDefault(MEMBER_SORT_DEFAULT),
};

const SORTS: Record<"lists" | "members", readonly string[]> = {
	lists: ["name", "createdAt"],
	members: ["name", "createdAt"],
};

function normalize(sort: string, kind: "lists" | "members", fallback: string) {
	const [field, direction] = sort.split(":");
	return SORTS[kind].includes(field ?? "") &&
		(direction === "asc" || direction === "desc")
		? sort
		: fallback;
}

export function listListQuery(params: ListListParams): Query {
	return {
		search: params.search.trim() || undefined,
		sort: normalize(params.sort, "lists", LIST_SORT_DEFAULT),
		limit: params.size,
		cursor: params.cursor ?? undefined,
	};
}

export function memberListQuery(params: ListListParams): Query {
	return {
		search: params.search.trim() || undefined,
		sort: normalize(params.sort, "members", MEMBER_SORT_DEFAULT),
		limit: params.size,
		cursor: params.cursor ?? undefined,
	};
}

export const contactListHref = (id: string) => `/contact-lists/${id}` as const;
