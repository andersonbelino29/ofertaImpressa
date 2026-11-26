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
import type { Company, CompanyInput } from "../model/types";

const page = <T>(body: ListEnvelope<T>): Page<T> => ({
	items: body.data,
	nextCursor: body.meta.page.nextCursor,
});
const data = <T>(body: Envelope<T>) => body.data;

/** Typed calls of Empresas (`/v1/companies*`). */
export function createCompaniesApi(platform: ApiClient = platformApi) {
	return {
		list: (query: Query) =>
			platform
				.get<ListEnvelope<Company>>("/v1/companies", { query })
				.then(page),
		summary: () =>
			platform.get<Envelope<StatusSummary>>("/v1/companies/summary").then(data),
		get: (id: string) =>
			platform.get<Envelope<Company>>(`/v1/companies/${id}`).then(data),
		create: (input: CompanyInput) =>
			platform.post<Envelope<Company>>("/v1/companies", input).then(data),
		update: (id: string, input: Partial<CompanyInput>) =>
			platform
				.patch<Envelope<Company>>(`/v1/companies/${id}`, input)
				.then(data),
		changeStatus: (id: string, status: RecordStatus) =>
			platform
				.post<Envelope<Company>>(`/v1/companies/${id}/status`, { status })
				.then(data),
		delete: (id: string) => platform.delete(`/v1/companies/${id}`),
	};
}

export const companiesApi = createCompaniesApi();
