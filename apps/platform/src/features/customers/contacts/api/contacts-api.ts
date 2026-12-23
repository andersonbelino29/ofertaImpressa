import type {
	ApiClient,
	Envelope,
	ListEnvelope,
	Query,
} from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";
import type {
	BulkBody,
	BulkResult,
	Contact,
	ContactInputBody,
	ContactListRef,
	ContactPatchBody,
	ContactsSummary,
	ConversationMessage,
	EngagementToday,
	ImportResult,
	Page,
	SendMessageInput,
	WelcomeMessage,
} from "../model/types";

export const page = <T>(body: ListEnvelope<T>): Page<T> => ({
	items: body.data,
	nextCursor: body.meta.page.nextCursor,
});
export const data = <T>(body: Envelope<T>) => body.data;

/**
 * Typed calls of Clientes › Contatos: crm (`/v1/contacts`) plus what the
 * screen reads from communication (conversations, welcome message) and
 * analytics (engagement today).
 */
export function createContactsApi(platform: ApiClient = platformApi) {
	return {
		contacts: {
			list: (query: Query) =>
				platform
					.get<ListEnvelope<Contact>>("/v1/contacts", { query })
					.then(page),
			summary: (storeId?: string[]) =>
				platform
					.get<Envelope<ContactsSummary>>("/v1/contacts/summary", {
						query: { storeId },
					})
					.then(data),
			get: (id: string) =>
				platform.get<Envelope<Contact>>(`/v1/contacts/${id}`).then(data),
			lists: (id: string) =>
				platform
					.get<Envelope<ContactListRef[]>>(`/v1/contacts/${id}/lists`)
					.then(data),
			create: (input: ContactInputBody) =>
				platform.post<Envelope<Contact>>("/v1/contacts", input).then(data),
			update: (id: string, input: ContactPatchBody) =>
				platform
					.patch<Envelope<Contact>>(`/v1/contacts/${id}`, input)
					.then(data),
			changeStatus: (id: string, status: Contact["status"]) =>
				platform
					.post<Envelope<Contact>>(`/v1/contacts/${id}/status`, { status })
					.then(data),
			delete: (id: string) => platform.delete(`/v1/contacts/${id}`),
			bulk: (body: BulkBody) =>
				platform
					.post<Envelope<BulkResult>>("/v1/contacts/bulk", body)
					.then(data),
			import: (storeId: string, file: File) => {
				const form = new FormData();
				form.set("storeId", storeId);
				form.set("file", file);
				return platform
					.upload<Envelope<ImportResult>>("/v1/contacts/imports", form)
					.then(data);
			},
			/** CSV with the list filters (BOM + `;`), as a Blob. */
			exportCsv: (query: Query) =>
				platform.blob("/v1/contacts/export.csv", query),
		},
		conversations: {
			messages: (contactId: string) =>
				platform
					.get<Envelope<ConversationMessage[]>>(
						`/v1/conversations/${contactId}/messages`,
					)
					.then(data),
			send: (contactId: string, input: SendMessageInput) =>
				platform
					.post<Envelope<ConversationMessage>>(
						`/v1/conversations/${contactId}/messages`,
						input,
					)
					.then(data),
		},
		welcome: {
			get: (storeId: string) =>
				platform
					.get<Envelope<WelcomeMessage>>(`/v1/welcome-messages/${storeId}`)
					.then(data),
			save: (storeId: string, body: string) =>
				platform
					.put<Envelope<WelcomeMessage>>(`/v1/welcome-messages/${storeId}`, {
						body,
					})
					.then(data),
			improve: (body: string) =>
				platform
					.post<Envelope<{ body: string }>>("/v1/welcome-messages/improve", {
						body,
					})
					.then(data),
		},
		analytics: {
			engagementToday: (storeId?: string) =>
				platform
					.get<Envelope<EngagementToday>>("/v1/analytics/engagement-today", {
						query: { storeId },
					})
					.then(data),
		},
	};
}

export const contactsApi = createContactsApi();
