"use client";

import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { saveFile } from "@/lib/api/save-file";
import { isIsoDate } from "../model/period";
import type { DashboardQuery, StoreFlowInput } from "../model/types";
import { dashboardApi } from "./dashboard-api";

/** Indicators refresh every 30 s while the tab is visible, and on focus. */
export const REFRESH_MS = 30_000;

export const dashboardKeys = {
	all: ["analytics"] as const,
	overview: (query: DashboardQuery | null) =>
		["analytics", "dashboard", query] as const,
	flow: (storeId: string, day: string) =>
		["analytics", "store-flow", storeId, day] as const,
};

export function useDashboard(query: DashboardQuery | null) {
	return useQuery({
		queryKey: dashboardKeys.overview(query),
		queryFn: () => dashboardApi.overview(query as DashboardQuery),
		enabled: query !== null,
		placeholderData: keepPreviousData,
		refetchInterval: REFRESH_MS,
		refetchOnWindowFocus: true,
	});
}

/** Existing value of a store/day (pre-fills the "Inserir fluxo" dialog). */
export function useStoreFlow(storeId: string, day: string, enabled = true) {
	return useQuery({
		queryKey: dashboardKeys.flow(storeId, day),
		queryFn: () => dashboardApi.flow(storeId, day),
		enabled: enabled && storeId !== "" && isIsoDate(day),
		staleTime: 0,
	});
}

/** Saving replaces the value of the day; every indicator is reloaded. */
export function useSaveStoreFlow() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (input: StoreFlowInput) => dashboardApi.saveFlow(input),
		onSuccess: () => client.invalidateQueries({ queryKey: dashboardKeys.all }),
	});
}

export function useExportDashboard() {
	return useMutation({
		mutationFn: async (query: DashboardQuery) => {
			const blob = await dashboardApi.exportCsv(query);
			saveFile(blob, `OfertaHub_${query.from}_${query.to}.csv`);
		},
	});
}
