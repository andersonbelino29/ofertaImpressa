import type { Envelope } from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";
import type {
	EngagementToday,
	KiosksPerformanceData,
	PerformanceQuery,
	StoresPerformanceData,
} from "../model/types";

const api = platformApi;

export const analyticsApi = {
	storesPerformance: (query: PerformanceQuery) =>
		api
			.get<Envelope<StoresPerformanceData>>(
				"/v1/analytics/stores-performance",
				{ query },
			)
			.then((body) => body.data),
	kiosksPerformance: (query: PerformanceQuery) =>
		api
			.get<Envelope<KiosksPerformanceData>>(
				"/v1/analytics/kiosks-performance",
				{ query },
			)
			.then((body) => body.data),
	/** Contatos: "Conversão hoje" / "Recorrência hoje". */
	engagementToday: (storeId?: string | null) =>
		api
			.get<Envelope<EngagementToday>>("/v1/analytics/engagement-today", {
				query: { storeId: storeId ?? undefined },
			})
			.then((body) => body.data),
};
