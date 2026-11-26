import type { Query } from "@/lib/api/api-client";

export const companyKeys = {
	all: ["companies"] as const,
	list: (query: Query) => ["companies", "list", query] as const,
	summary: () => ["companies", "summary"] as const,
	detail: (id: string) => ["companies", "detail", id] as const,
	options: () => ["companies", "options"] as const,
};
