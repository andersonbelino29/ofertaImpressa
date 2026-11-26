"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { REFRESH_MS } from "@/features/dashboard/api/hooks";
import type { PerformanceQuery } from "../model/types";
import { analyticsApi } from "./analytics-api";

export const analyticsKeys = {
	stores: (query: PerformanceQuery | null) =>
		["analytics", "stores-performance", query] as const,
	kiosks: (query: PerformanceQuery | null) =>
		["analytics", "kiosks-performance", query] as const,
	engagementToday: (storeId: string | null) =>
		["analytics", "engagement-today", storeId] as const,
};

const live = {
	placeholderData: keepPreviousData,
	refetchInterval: REFRESH_MS,
	refetchOnWindowFocus: true,
} as const;

/** Lojas page indicators (refreshed every 30 s). */
export function useStoresPerformance(query: PerformanceQuery | null) {
	return useQuery({
		queryKey: analyticsKeys.stores(query),
		queryFn: () => analyticsApi.storesPerformance(query as PerformanceQuery),
		enabled: query !== null,
		...live,
	});
}

/** Totens page indicators (refreshed every 30 s). */
export function useKiosksPerformance(query: PerformanceQuery | null) {
	return useQuery({
		queryKey: analyticsKeys.kiosks(query),
		queryFn: () => analyticsApi.kiosksPerformance(query as PerformanceQuery),
		enabled: query !== null,
		...live,
	});
}

/** Today's journeys (Brasília) for the Contatos cards; `storeId` optional. */
export function useEngagementToday(storeId?: string | null) {
	return useQuery({
		queryKey: analyticsKeys.engagementToday(storeId ?? null),
		queryFn: () => analyticsApi.engagementToday(storeId),
		refetchInterval: REFRESH_MS,
		refetchOnWindowFocus: true,
	});
}
