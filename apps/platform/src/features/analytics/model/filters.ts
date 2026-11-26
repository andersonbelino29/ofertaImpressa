import { addDays, isValidRange } from "@/features/dashboard/model/period";
import type { DashboardOrigin } from "@/features/dashboard/model/types";
import type { PerformanceQuery } from "./types";

export const ALL_STORES = "all";

/** Filters of the Lojas/Totens sections (local state: they are embedded). */
export type PerformanceFilterState = {
	store: string;
	from: string;
	to: string;
	origin: DashboardOrigin;
};

/** Default: the last 30 days, today included. */
export function defaultPerformanceFilters(
	today: string,
): PerformanceFilterState {
	return {
		store: ALL_STORES,
		from: addDays(today, -29),
		to: today,
		origin: "all",
	};
}

/** API query, or `null` when De/Até is not a valid range of ≤ 366 days. */
export function performanceQueryOf(
	state: PerformanceFilterState,
): PerformanceQuery | null {
	if (!isValidRange({ from: state.from, to: state.to })) return null;
	return {
		from: state.from,
		to: state.to,
		storeId: state.store === ALL_STORES ? undefined : state.store,
		origin: state.origin,
	};
}

/** "Rua · Cidade · UF" line of a store (only the parts it has). */
export function storeLocation(store: {
	city: string | null;
	state: string | null;
}): string {
	return [store.city, store.state].filter(Boolean).join(" · ");
}
