"use client";

import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { Query } from "@/lib/api/api-client";
import { contactListKeys } from "../../lists/api/query-keys";
import type {
	BulkBody,
	Contact,
	ContactInputBody,
	ContactPatchBody,
	SendMessageInput,
} from "../model/types";
import { contactsApi } from "./contacts-api";
import { contactKeys } from "./query-keys";

const api = contactsApi;

/** List that keeps the previous page on screen while the next one loads. */
export function useContacts(query: Query, enabled = true) {
	return useQuery({
		queryKey: contactKeys.list(query),
		queryFn: () => api.contacts.list(query),
		placeholderData: keepPreviousData,
		enabled,
	});
}

export function useContactsSummary(storeIds?: string[]) {
	return useQuery({
		queryKey: contactKeys.summary(storeIds),
		queryFn: () => api.contacts.summary(storeIds),
		placeholderData: keepPreviousData,
	});
}

export function useContact(id: string | undefined) {
	return useQuery({
		queryKey: contactKeys.detail(id ?? ""),
		queryFn: () => api.contacts.get(id as string),
		enabled: Boolean(id),
	});
}

export function useContactLists(id: string | undefined) {
	return useQuery({
		queryKey: contactKeys.lists(id ?? ""),
		queryFn: () => api.contacts.lists(id as string),
		enabled: Boolean(id),
	});
}

/** analytics: no retry, the cards show "—" while it fails. */
export function useEngagementToday(storeId?: string) {
	return useQuery({
		queryKey: contactKeys.engagement(storeId),
		queryFn: () => api.analytics.engagementToday(storeId),
		retry: false,
	});
}

export function useConversation(contactId: string | undefined) {
	return useQuery({
		queryKey: contactKeys.messages(contactId ?? ""),
		queryFn: () => api.conversations.messages(contactId as string),
		enabled: Boolean(contactId),
	});
}

export function useWelcomeMessage(storeId: string | undefined) {
	return useQuery({
		queryKey: contactKeys.welcome(storeId ?? ""),
		queryFn: () => api.welcome.get(storeId as string),
		enabled: Boolean(storeId),
	});
}

/** Writes invalidate contacts (list, summary, detail) and lists (counts). */
function useInvalidateContacts() {
	const client = useQueryClient();
	return () =>
		Promise.all([
			client.invalidateQueries({ queryKey: contactKeys.all }),
			client.invalidateQueries({ queryKey: contactListKeys.all }),
		]);
}

export function useSaveContact() {
	const invalidate = useInvalidateContacts();
	return useMutation({
		mutationFn: (args: { id?: string; input: ContactInputBody }) => {
			if (!args.id) return api.contacts.create(args.input);
			const { storeId: _storeId, ...patch } = args.input;
			return api.contacts.update(args.id, patch satisfies ContactPatchBody);
		},
		onSuccess: invalidate,
	});
}

export function useChangeContactStatus() {
	const invalidate = useInvalidateContacts();
	return useMutation({
		mutationFn: (args: { id: string; status: Contact["status"] }) =>
			api.contacts.changeStatus(args.id, args.status),
		onSuccess: invalidate,
	});
}

export function useDeleteContact() {
	const invalidate = useInvalidateContacts();
	return useMutation({
		mutationFn: (id: string) => api.contacts.delete(id),
		onSuccess: invalidate,
	});
}

export function useBulkContacts() {
	const invalidate = useInvalidateContacts();
	return useMutation({
		mutationFn: (body: BulkBody) => api.contacts.bulk(body),
		onSuccess: invalidate,
	});
}

export function useImportContacts() {
	const invalidate = useInvalidateContacts();
	return useMutation({
		mutationFn: (args: { storeId: string; file: File }) =>
			api.contacts.import(args.storeId, args.file),
		onSuccess: invalidate,
	});
}

export function useSendMessage(contactId: string) {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (input: SendMessageInput) =>
			api.conversations.send(contactId, input),
		onSuccess: () =>
			Promise.all([
				client.invalidateQueries({
					queryKey: contactKeys.messages(contactId),
				}),
				client.invalidateQueries({ queryKey: contactKeys.all }),
			]),
	});
}

export function useSaveWelcomeMessage() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (args: { storeId: string; body: string }) =>
			api.welcome.save(args.storeId, args.body),
		onSuccess: (saved) => {
			client.setQueryData(contactKeys.welcome(saved.storeId), saved);
		},
	});
}

export function useImproveWelcomeMessage() {
	return useMutation({
		mutationFn: (body: string) => api.welcome.improve(body),
	});
}
