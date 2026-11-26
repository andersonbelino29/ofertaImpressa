import type { Query } from "@/lib/api/api-client";

/** Query keys by filter; writes invalidate `all` (lists, summary, detail). */
export const contactKeys = {
	all: ["crm", "contacts"] as const,
	list: (query: Query) => ["crm", "contacts", "list", query] as const,
	summary: (storeIds: string[] | undefined) =>
		["crm", "contacts", "summary", storeIds ?? []] as const,
	detail: (id: string) => ["crm", "contacts", "detail", id] as const,
	lists: (id: string) => ["crm", "contacts", "lists", id] as const,
	messages: (contactId: string) =>
		["communication", "conversations", contactId] as const,
	welcome: (storeId: string) =>
		["communication", "welcome-messages", storeId] as const,
	engagement: (storeId: string | undefined) =>
		["analytics", "engagement-today", storeId ?? "all"] as const,
};
