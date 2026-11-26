import {
	parseAsArrayOf,
	parseAsInteger,
	parseAsString,
	parseAsStringLiteral,
} from "nuqs";
import type { Query } from "@/lib/api/api-client";
import { CAMPAIGN_STATUSES, type CampaignStatus } from "./types";

export const CAMPAIGN_SORT_DEFAULT = "createdAt:desc";
const SORT_FIELDS = ["createdAt", "name"];

/** Campaigns in the URL: `?search=&status=draft,scheduled&sort=&size=&cursor=`. */
export const campaignListParams = {
	search: parseAsString.withDefault(""),
	status: parseAsArrayOf(parseAsStringLiteral(CAMPAIGN_STATUSES)).withDefault(
		[],
	),
	sort: parseAsString.withDefault(CAMPAIGN_SORT_DEFAULT),
	size: parseAsInteger.withDefault(10),
	cursor: parseAsString,
};

export type CampaignListParams = {
	search: string;
	status: CampaignStatus[];
	sort: string;
	size: number;
	cursor: string | null;
};

function normalizeSort(sort: string) {
	const [field, direction] = sort.split(":");
	return SORT_FIELDS.includes(field ?? "") &&
		(direction === "asc" || direction === "desc")
		? sort
		: CAMPAIGN_SORT_DEFAULT;
}

export function campaignListQuery(params: CampaignListParams): Query {
	return {
		search: params.search.trim() || undefined,
		status: params.status.length ? params.status : undefined,
		sort: normalizeSort(params.sort),
		limit: params.size,
		cursor: params.cursor ?? undefined,
	};
}

export const CAMPAIGNS_HREF = "/message-campaigns";
export const NEW_CAMPAIGN_HREF = "/message-campaigns/new";
export const campaignHref = (id: string) => `/message-campaigns/${id}` as const;
export const editCampaignHref = (id: string) =>
	`/message-campaigns/${id}?edit=1` as const;
