"use client";

import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { Query } from "@/lib/api/api-client";
import { contactKeys } from "../../contacts/api/query-keys";
import type {
	ContactListInputBody,
	ContactListPatchBody,
} from "../model/types";
import { listsApi } from "./lists-api";
import { contactListKeys } from "./query-keys";

const api = listsApi;

export function useContactListsPage(query: Query) {
	return useQuery({
		queryKey: contactListKeys.list(query),
		queryFn: () => api.list(query),
		placeholderData: keepPreviousData,
	});
}

/** Every list by name, for selects ("Inserir em lista"). */
export function useAllContactLists(enabled = true) {
	return useQuery({
		queryKey: contactListKeys.list({ limit: 100, sort: "name:asc" }),
		queryFn: () => api.list({ limit: 100, sort: "name:asc" }),
		enabled,
	});
}

export function useContactListsSummary() {
	return useQuery({
		queryKey: contactListKeys.summary(),
		queryFn: () => api.summary(),
	});
}

export function useContactList(id: string | undefined) {
	return useQuery({
		queryKey: contactListKeys.detail(id ?? ""),
		queryFn: () => api.get(id as string),
		enabled: Boolean(id),
	});
}

export function useListMembers(id: string, query: Query) {
	return useQuery({
		queryKey: contactListKeys.members(id, query),
		queryFn: () => api.members(id, query),
		placeholderData: keepPreviousData,
	});
}

/** Writes invalidate lists (counts) and contacts (their lists). */
function useInvalidateLists() {
	const client = useQueryClient();
	return () =>
		Promise.all([
			client.invalidateQueries({ queryKey: contactListKeys.all }),
			client.invalidateQueries({ queryKey: contactKeys.all }),
		]);
}

export function useCreateContactList() {
	const invalidate = useInvalidateLists();
	return useMutation({
		mutationFn: (input: ContactListInputBody) => api.create(input),
		onSuccess: invalidate,
	});
}

export function useUpdateContactList() {
	const invalidate = useInvalidateLists();
	return useMutation({
		mutationFn: (args: { id: string; input: ContactListPatchBody }) =>
			api.update(args.id, args.input),
		onSuccess: invalidate,
	});
}

export function useArchiveContactList() {
	const invalidate = useInvalidateLists();
	return useMutation({
		mutationFn: (id: string) => api.archive(id),
		onSuccess: invalidate,
	});
}

export function useAddListMembers() {
	const invalidate = useInvalidateLists();
	return useMutation({
		mutationFn: (args: { id: string; contactIds: string[] }) =>
			api.addMembers(args.id, args.contactIds),
		onSuccess: invalidate,
	});
}

export function useRemoveListMember() {
	const invalidate = useInvalidateLists();
	return useMutation({
		mutationFn: (args: { id: string; contactId: string }) =>
			api.removeMember(args.id, args.contactId),
		onSuccess: invalidate,
	});
}
