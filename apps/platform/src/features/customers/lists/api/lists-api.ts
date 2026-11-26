import type {
	ApiClient,
	Envelope,
	ListEnvelope,
	Query,
} from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";
import type { Contact, Page } from "../../contacts/model/types";
import type {
	ContactList,
	ContactListInputBody,
	ContactListPatchBody,
} from "../model/types";

const page = <T>(body: ListEnvelope<T>): Page<T> => ({
	items: body.data,
	nextCursor: body.meta.page.nextCursor,
});
const data = <T>(body: Envelope<T>) => body.data;

/** Typed calls of Clientes › Listas (`/v1/contact-lists`). */
export function createListsApi(platform: ApiClient = platformApi) {
	return {
		list: (query: Query) =>
			platform
				.get<ListEnvelope<ContactList>>("/v1/contact-lists", { query })
				.then(page),
		summary: () =>
			platform
				.get<Envelope<{ total: number }>>("/v1/contact-lists/summary")
				.then(data),
		get: (id: string) =>
			platform.get<Envelope<ContactList>>(`/v1/contact-lists/${id}`).then(data),
		create: (input: ContactListInputBody) =>
			platform
				.post<Envelope<ContactList>>("/v1/contact-lists", input)
				.then(data),
		update: (id: string, input: ContactListPatchBody) =>
			platform
				.patch<Envelope<ContactList>>(`/v1/contact-lists/${id}`, input)
				.then(data),
		/** Archives the list (it disappears; contacts stay). */
		archive: (id: string) => platform.delete(`/v1/contact-lists/${id}`),
		members: (id: string, query: Query) =>
			platform
				.get<ListEnvelope<Contact>>(`/v1/contact-lists/${id}/members`, {
					query,
				})
				.then(page),
		addMembers: (id: string, contactIds: string[]) =>
			platform
				.post<Envelope<{ added: number }>>(`/v1/contact-lists/${id}/members`, {
					contactIds,
				})
				.then(data),
		removeMember: (id: string, contactId: string) =>
			platform.delete(`/v1/contact-lists/${id}/members/${contactId}`),
	};
}

export const listsApi = createListsApi();
