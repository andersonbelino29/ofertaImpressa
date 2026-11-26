import type {
	ApiClient,
	Envelope,
	ListEnvelope,
	Query,
} from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";
import type {
	Page,
	RecordStatus,
	StatusSummary,
} from "../../shared/model/types";
import type { OpeningHour, Store, StoreInput } from "../model/types";

const page = <T>(body: ListEnvelope<T>): Page<T> => ({
	items: body.data,
	nextCursor: body.meta.page.nextCursor,
});
const data = <T>(body: Envelope<T>) => body.data;

/** Typed calls of Lojas (`/v1/stores*`). */
export function createStoresApi(platform: ApiClient = platformApi) {
	return {
		list: (query: Query) =>
			platform.get<ListEnvelope<Store>>("/v1/stores", { query }).then(page),
		summary: () =>
			platform.get<Envelope<StatusSummary>>("/v1/stores/summary").then(data),
		get: (id: string) =>
			platform.get<Envelope<Store>>(`/v1/stores/${id}`).then(data),
		create: (input: StoreInput) =>
			platform.post<Envelope<Store>>("/v1/stores", input).then(data),
		update: (id: string, input: Partial<StoreInput>) =>
			platform.patch<Envelope<Store>>(`/v1/stores/${id}`, input).then(data),
		changeStatus: (id: string, status: RecordStatus) =>
			platform
				.post<Envelope<Store>>(`/v1/stores/${id}/status`, { status })
				.then(data),
		setOpeningHours: (id: string, openingHours: OpeningHour[]) =>
			platform
				.put<Envelope<Store>>(`/v1/stores/${id}/opening-hours`, {
					openingHours,
				})
				.then(data),
		delete: (id: string) => platform.delete(`/v1/stores/${id}`),
		exportCsv: (query: Query) => platform.blob("/v1/stores/export.csv", query),
	};
}

export const storesApi = createStoresApi();
