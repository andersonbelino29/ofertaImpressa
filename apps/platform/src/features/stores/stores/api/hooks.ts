"use client";

import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { Query } from "@/lib/api/api-client";
import type { RecordStatus } from "../../shared/model/types";
import type { OpeningHour, StoreInput } from "../model/types";
import { storeKeys } from "./query-keys";
import { storesApi } from "./stores-api";

export function useStores(query: Query) {
	return useQuery({
		queryKey: storeKeys.list(query),
		queryFn: () => storesApi.list(query),
		placeholderData: keepPreviousData,
	});
}

export function useStoresSummary() {
	return useQuery({
		queryKey: storeKeys.summary(),
		queryFn: () => storesApi.summary(),
	});
}

export function useStore(id: string | undefined) {
	return useQuery({
		queryKey: storeKeys.detail(id ?? ""),
		queryFn: () => storesApi.get(id as string),
		enabled: Boolean(id),
	});
}

function useInvalidateStores() {
	const client = useQueryClient();
	return () =>
		Promise.all([
			client.invalidateQueries({ queryKey: storeKeys.all }),
			// company store counts change with the stores
			client.invalidateQueries({ queryKey: ["companies"] }),
		]);
}

/** Saves the store and then its opening hours (`PUT /opening-hours`). */
export function useSaveStore(id?: string) {
	const invalidate = useInvalidateStores();
	return useMutation({
		mutationFn: async (input: {
			store: StoreInput;
			openingHours: OpeningHour[];
		}) => {
			const saved = id
				? await storesApi.update(id, input.store)
				: await storesApi.create(input.store);
			await storesApi.setOpeningHours(saved.id, input.openingHours);
			return saved;
		},
		onSettled: invalidate,
	});
}

export function useChangeStoreStatus() {
	const invalidate = useInvalidateStores();
	return useMutation({
		mutationFn: (input: { id: string; status: RecordStatus }) =>
			storesApi.changeStatus(input.id, input.status),
		onSuccess: invalidate,
	});
}

export function useDeleteStore() {
	const invalidate = useInvalidateStores();
	return useMutation({
		mutationFn: (id: string) => storesApi.delete(id),
		onSuccess: invalidate,
	});
}
