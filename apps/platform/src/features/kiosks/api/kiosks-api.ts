import type { KioskInput } from "@offer-hub/kiosks";
import type {
	ApiClient,
	Envelope,
	ListEnvelope,
	Query,
} from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";
import type {
	Installation,
	Kiosk,
	KiosksSummary,
	LayoutSaveInput,
	LayoutView,
	LicensePlan,
	Page,
	PairingCode,
	PaymentMethod,
	StationSnapshot,
} from "../model/types";

const page = <T>(body: ListEnvelope<T>): Page<T> => ({
	items: body.data,
	nextCursor: body.meta.page.nextCursor,
});
const data = <T>(body: Envelope<T>) => body.data;

export type KioskPatch = Partial<KioskInput>;

/** Typed calls of Totens (kiosks area, `/v1/kiosks*`, `/v1/kiosk-layouts`). */
export function createKiosksApi(platform: ApiClient = platformApi) {
	return {
		kiosks: {
			list: (query: Query) =>
				platform.get<ListEnvelope<Kiosk>>("/v1/kiosks", { query }).then(page),
			summary: () =>
				platform.get<Envelope<KiosksSummary>>("/v1/kiosks/summary").then(data),
			get: (id: string) =>
				platform.get<Envelope<Kiosk>>(`/v1/kiosks/${id}`).then(data),
			create: (input: KioskInput) =>
				platform.post<Envelope<Kiosk>>("/v1/kiosks", input).then(data),
			update: (id: string, input: KioskPatch) =>
				platform.patch<Envelope<Kiosk>>(`/v1/kiosks/${id}`, input).then(data),
			activate: (
				id: string,
				input: { plan: LicensePlan; paymentMethod: PaymentMethod },
			) =>
				platform
					.post<Envelope<Kiosk>>(`/v1/kiosks/${id}/activate`, input)
					.then(data),
			changeStatus: (id: string, status: "active" | "inactive") =>
				platform
					.post<Envelope<Kiosk>>(`/v1/kiosks/${id}/status`, { status })
					.then(data),
			delete: (id: string) => platform.delete(`/v1/kiosks/${id}`),
		},
		stations: {
			pairingCode: (id: string) =>
				platform
					.post<Envelope<PairingCode>>(`/v1/kiosks/${id}/pairing-code`)
					.then(data),
			installation: (id: string) =>
				platform
					.get<Envelope<Installation>>(`/v1/kiosks/${id}/installation`)
					.then(data),
			release: (id: string) => platform.delete(`/v1/kiosks/${id}/installation`),
		},
		layouts: {
			get: (storeId: string, kioskId?: string | null) =>
				platform
					.get<Envelope<LayoutView>>("/v1/kiosk-layouts", {
						query: { storeId, kioskId: kioskId ?? undefined },
					})
					.then(data),
			save: (input: LayoutSaveInput) =>
				platform.put<Envelope<unknown>>("/v1/kiosk-layouts", input).then(data),
		},
		simulation: {
			snapshot: (storeId: string, kioskId?: string | null) =>
				platform
					.get<Envelope<StationSnapshot>>("/v1/kiosks/simulation/snapshot", {
						query: { storeId, kioskId: kioskId ?? undefined },
					})
					.then(data),
		},
		/** Logo upload (store-network endpoint): multipart `file` → `{ url }`. */
		uploadLogo: (file: File) => {
			const form = new FormData();
			form.append("file", file);
			return platform
				.upload<Envelope<{ url: string; key?: string }> | { url: string }>(
					"/v1/uploads/logos",
					form,
				)
				.then((body) => ("data" in body ? body.data.url : body.url));
		},
	};
}

export const kiosksApi = createKiosksApi();
export type KiosksApi = ReturnType<typeof createKiosksApi>;
