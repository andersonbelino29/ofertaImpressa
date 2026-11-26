import type { Query } from "@/lib/api/api-client";

/** Query keys by filter; writes invalidate `all` (list, summary, detail). */
export const kioskKeys = {
	all: ["kiosks"] as const,
	list: (query: Query) => ["kiosks", "list", query] as const,
	summary: () => ["kiosks", "summary"] as const,
	detail: (id: string) => ["kiosks", "detail", id] as const,
	installation: (id: string) => ["kiosks", "installation", id] as const,
	layouts: ["kiosks", "layouts"] as const,
	layout: (storeId: string, kioskId?: string | null) =>
		["kiosks", "layouts", storeId, kioskId ?? "default"] as const,
};
