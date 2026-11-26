import type { Query } from "@/lib/api/api-client";

export const contactListKeys = {
	all: ["crm", "contact-lists"] as const,
	list: (query: Query) => ["crm", "contact-lists", "list", query] as const,
	summary: () => ["crm", "contact-lists", "summary"] as const,
	detail: (id: string) => ["crm", "contact-lists", "detail", id] as const,
	members: (id: string, query: Query) =>
		["crm", "contact-lists", "members", id, query] as const,
};
