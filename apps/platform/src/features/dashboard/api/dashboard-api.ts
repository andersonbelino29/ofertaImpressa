import type { Envelope } from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";
import type {
	DashboardOverview,
	DashboardQuery,
	StoreFlow,
	StoreFlowInput,
} from "../model/types";

const api = platformApi;

export const dashboardApi = {
	overview: (query: DashboardQuery) =>
		api
			.get<Envelope<DashboardOverview>>("/v1/analytics/dashboard", { query })
			.then((body) => body.data),
	/** CSV `Loja;Impressões;Novos cadastros;Ofertas vigentes`. */
	exportCsv: (query: DashboardQuery) =>
		api.blob("/v1/analytics/dashboard/export.csv", query),
	flow: (storeId: string, day: string) =>
		api
			.get<Envelope<StoreFlow>>("/v1/analytics/store-flows", {
				query: { storeId, day },
			})
			.then((body) => body.data),
	saveFlow: (input: StoreFlowInput) =>
		api
			.put<Envelope<StoreFlow>>("/v1/analytics/store-flows", input)
			.then((body) => body.data),
};
