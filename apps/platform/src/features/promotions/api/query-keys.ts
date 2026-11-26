import type { Query } from "@/lib/api/api-client";

/** Writes invalidate `all` (lists, summary and details). */
export const promotionKeys = {
	all: ["promotions"] as const,
	list: (query: Query) => ["promotions", "list", query] as const,
	summary: (query: Query) => ["promotions", "summary", query] as const,
	detail: (id: string) => ["promotions", "detail", id] as const,
};
