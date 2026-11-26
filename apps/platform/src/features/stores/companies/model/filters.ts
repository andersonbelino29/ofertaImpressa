import { parseAsInteger, parseAsString } from "nuqs";
import type { Query } from "@/lib/api/api-client";
import { statusesOf } from "../../stores/model/filters";

export const COMPANY_SORT_DEFAULT = "tradeName:asc";
const SORT_FIELDS = ["tradeName", "legalName", "createdAt"] as const;

/** Empresas list state in the URL: `?search=&status=&sort=&size=&cursor=`. */
export const companyListParams = {
	search: parseAsString.withDefault(""),
	status: parseAsString.withDefault(""),
	sort: parseAsString.withDefault(COMPANY_SORT_DEFAULT),
	size: parseAsInteger.withDefault(12),
	cursor: parseAsString,
};

export type CompanyListParams = {
	search: string;
	status: string;
	sort: string;
	size: number;
	cursor: string | null;
};

export function normalizeCompanySort(sort: string) {
	const [field, direction] = sort.split(":");
	return (SORT_FIELDS as readonly string[]).includes(field ?? "") &&
		(direction === "asc" || direction === "desc")
		? sort
		: COMPANY_SORT_DEFAULT;
}

export function companyListQuery(params: CompanyListParams): Query {
	const status = statusesOf(params.status);
	return {
		search: params.search.trim() || undefined,
		status: status.length > 0 ? status.join(",") : undefined,
		sort: normalizeCompanySort(params.sort),
		limit: params.size,
		cursor: params.cursor ?? undefined,
	};
}

export const companyHref = (id: string) => `/companies/${id}` as const;
export const companyEditHref = (id: string) => `/companies/${id}/edit` as const;
