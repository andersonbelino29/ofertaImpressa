import type { ErpImportProgress } from "@offer-hub/promotions";
import type {
	ApiClient,
	Envelope,
	ListEnvelope,
	Query,
} from "@/lib/api/api-client";
import { ApiError } from "@/lib/api/api-error";
import { platformApi } from "@/lib/api/clients";
import { applySysmoLine, takeSysmoLines } from "../model/sysmo-log";
import type {
	NormalizedItems,
	Page,
	Promotion,
	PromotionItemInput,
	PromotionListItem,
	PromotionsSummary,
	PublishInput,
	PublishResult,
	ReportImport,
	SaveResult,
	SysmoImport,
	UpdateInput,
} from "../model/types";

const page = <T>(body: ListEnvelope<T>): Page<T> => ({
	items: body.data,
	nextCursor: body.meta.page.nextCursor,
});
const data = <T>(body: Envelope<T>) => body.data;

const fileForm = (file: File) => {
	const form = new FormData();
	form.append("file", file);
	return form;
};

/** Typed calls of Promoções (`/v1/promotions`). */
export function createPromotionsApi(platform: ApiClient = platformApi) {
	return {
		list: (query: Query) =>
			platform
				.get<ListEnvelope<PromotionListItem>>("/v1/promotions", { query })
				.then(page),
		summary: (query: Query = {}) =>
			platform
				.get<Envelope<PromotionsSummary>>("/v1/promotions/summary", { query })
				.then(data),
		get: (id: string) =>
			platform.get<Envelope<Promotion>>(`/v1/promotions/${id}`).then(data),
		publish: (input: PublishInput) =>
			platform
				.post<Envelope<PublishResult>>("/v1/promotions", input)
				.then(data),
		update: (id: string, input: UpdateInput) =>
			platform
				.patch<Envelope<SaveResult>>(`/v1/promotions/${id}`, input)
				.then(data),
		disable: (id: string) =>
			platform
				.post<Envelope<Promotion>>(`/v1/promotions/${id}/disable`)
				.then(data),
		enable: (id: string, dates: { startsOn: string; endsOn: string }) =>
			platform
				.post<Envelope<Promotion>>(`/v1/promotions/${id}/enable`, dates)
				.then(data),
		approve: (id: string) =>
			platform
				.post<Envelope<PublishResult>>(`/v1/promotions/${id}/approve`)
				.then(data),
		delete: (id: string) => platform.delete(`/v1/promotions/${id}`),
		importSpreadsheet: (file: File) =>
			platform
				.upload<Envelope<NormalizedItems>>(
					"/v1/promotions/imports/spreadsheet",
					fileForm(file),
				)
				.then(data),
		importReport: (file: File) =>
			platform
				.upload<Envelope<ReportImport>>(
					"/v1/promotions/imports/erp-report",
					fileForm(file),
				)
				.then(data),
		importSysmo: (
			period: { from: string; to: string },
			onProgress?: (event: ErpImportProgress) => void,
		) => readSysmoProgress(platform, period, onProgress ?? (() => {})),
		normalize: (items: PromotionItemInput[]) =>
			platform
				.post<Envelope<NormalizedItems>>("/v1/promotions/normalize", { items })
				.then(data),
	};
}

async function readSysmoProgress(
	platform: ApiClient,
	period: { from: string; to: string },
	onProgress: (event: ErpImportProgress) => void,
): Promise<SysmoImport> {
	const response = await platform.postOpen(
		"/v1/promotions/imports/sysmo/progress",
		period,
	);
	const reader = response.body?.getReader();
	if (!reader)
		throw new ApiError({
			code: "erp_invalid_response",
			title: "Resposta inválida do Sysmo.",
			status: 502,
		});
	const decoder = new TextDecoder();
	let rest = "";
	let result: SysmoImport | null = null;
	for (;;) {
		const chunk = await reader.read();
		if (chunk.done) break;
		const taken = takeSysmoLines(
			rest + decoder.decode(chunk.value, { stream: true }),
		);
		rest = taken.rest;
		for (const line of taken.lines) {
			const done = applySysmoLine(line, onProgress);
			if (done) result = done;
		}
	}
	const tail = rest.trim();
	if (tail) {
		const done = applySysmoLine(tail, onProgress);
		if (done) result = done;
	}
	if (!result)
		throw new ApiError({
			code: "erp_invalid_response",
			title: "Resposta inválida do Sysmo.",
			status: 502,
		});
	return result;
}

export type PromotionsApi = ReturnType<typeof createPromotionsApi>;

export const promotionsApi = createPromotionsApi();
