import type { Query } from "@/lib/api/api-client";

/** Writes invalidate `all` (list, summary, detail) and the shell store pickers. */
export const storeKeys = {
	all: ["stores"] as const,
	list: (query: Query) => ["stores", "list", query] as const,
	summary: () => ["stores", "summary"] as const,
	detail: (id: string) => ["stores", "detail", id] as const,
};
