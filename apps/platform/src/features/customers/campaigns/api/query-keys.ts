import type { Query } from "@/lib/api/api-client";

export const campaignKeys = {
	all: ["communication", "message-campaigns"] as const,
	list: (query: Query) =>
		["communication", "message-campaigns", "list", query] as const,
	summary: () => ["communication", "message-campaigns", "summary"] as const,
	detail: (id: string) =>
		["communication", "message-campaigns", "detail", id] as const,
	contactLists: () => ["communication", "contact-list-options"] as const,
};
