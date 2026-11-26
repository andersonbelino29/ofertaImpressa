import type {
	ApiClient,
	Envelope,
	ListEnvelope,
	Query,
} from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";
import type {
	CampaignInputBody,
	CampaignSummary,
	ContactListOption,
	MessageCampaign,
	Page,
} from "../model/types";

const page = <T>(body: ListEnvelope<T>): Page<T> => ({
	items: body.data,
	nextCursor: body.meta.page.nextCursor,
});
const data = <T>(body: Envelope<T>) => body.data;
const BASE = "/v1/message-campaigns";

/** Typed calls of Clientes › Campanhas (`/v1/message-campaigns`). */
export function createCampaignsApi(platform: ApiClient = platformApi) {
	return {
		list: (query: Query) =>
			platform.get<ListEnvelope<MessageCampaign>>(BASE, { query }).then(page),
		summary: () =>
			platform.get<Envelope<CampaignSummary>>(`${BASE}/summary`).then(data),
		get: (id: string) =>
			platform.get<Envelope<MessageCampaign>>(`${BASE}/${id}`).then(data),
		create: (input: CampaignInputBody) =>
			platform.post<Envelope<MessageCampaign>>(BASE, input).then(data),
		update: (id: string, input: Partial<CampaignInputBody>) =>
			platform
				.patch<Envelope<MessageCampaign>>(`${BASE}/${id}`, input)
				.then(data),
		schedule: (id: string, scheduledAt: string) =>
			platform
				.post<Envelope<MessageCampaign>>(`${BASE}/${id}/schedule`, {
					scheduledAt,
				})
				.then(data),
		cancel: (id: string) =>
			platform
				.post<Envelope<MessageCampaign>>(`${BASE}/${id}/cancel`)
				.then(data),
		send: (id: string) =>
			platform.post<Envelope<MessageCampaign>>(`${BASE}/${id}/send`).then(data),
		delete: (id: string) => platform.delete(`${BASE}/${id}`),
		/** Short WhatsApp copy written by AI from the campaign context. */
		copy: (context: string) =>
			platform
				.post<Envelope<{ body: string }>>(`${BASE}/copy`, { context })
				.then(data),
		/** crm lists for the "Lista" select (first 100, by name). */
		contactLists: () =>
			platform
				.get<ListEnvelope<ContactListOption>>("/v1/contact-lists", {
					query: { limit: 100, sort: "name:asc" },
				})
				.then((body) => body.data),
	};
}

export const campaignsApi = createCampaignsApi();
