import type { ListEnvelope } from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";

/** What pickers need from `GET /v1/stores` (store-network). */
export type StoreOption = {
	id: string;
	name: string;
	legalName?: string;
	status?: "active" | "inactive";
	primaryColor?: string;
	secondaryColor?: string;
	logoUrl?: string | null;
	city?: string | null;
	state?: string | null;
};

export const ALL_STORES = "all";

export const storeOptionsQueryKey = ["stores", "options"] as const;

/** Active stores of the organization, by name (up to 100: one page). */
export async function fetchStoreOptions(): Promise<StoreOption[]> {
	const body = await platformApi.get<ListEnvelope<StoreOption>>("/v1/stores", {
		query: { status: "active", limit: 100, sort: "name:asc" },
	});
	return body.data;
}

/**
 * Summary shown on a multi-store picker, as in the MVP:
 * "Selecione uma ou mais lojas" · "<nome>" · "N lojas selecionadas" · "TODAS AS LOJAS".
 */
export function pickerSummary(
	selected: readonly string[],
	stores: readonly StoreOption[],
): string {
	if (selected.length === 0) return "Selecione uma ou mais lojas";
	if (stores.length > 0 && stores.every((s) => selected.includes(s.id)))
		return "TODAS AS LOJAS";
	if (selected.length === 1)
		return (
			stores.find((s) => s.id === selected[0])?.name ?? "1 loja selecionada"
		);
	return `${selected.length} lojas selecionadas`;
}

/** Toggles one store; `ALL_STORES` selects every store or clears them all. */
export function toggleStore(
	selected: readonly string[],
	id: string,
	stores: readonly StoreOption[],
): string[] {
	if (id === ALL_STORES) {
		const all = stores.map((s) => s.id);
		return all.every((s) => selected.includes(s)) ? [] : all;
	}
	return selected.includes(id)
		? selected.filter((s) => s !== id)
		: [...selected, id];
}
