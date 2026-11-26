"use client";

import type { KioskInput } from "@offer-hub/kiosks";
import {
	keepPreviousData,
	useInfiniteQuery,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { Query } from "@/lib/api/api-client";
import type {
	LayoutSaveInput,
	LicensePlan,
	PaymentMethod,
} from "../model/types";
import { type KioskPatch, kiosksApi } from "./kiosks-api";
import { kioskKeys } from "./query-keys";

/** Every Totem screen refreshes on its own every 30 s (last communication). */
export const KIOSKS_REFRESH_MS = 30_000;

export const KIOSKS_PAGE_SIZE = 24;

/** Device cards: pages of 24 ("Carregar mais"), refreshed every 30 s. */
export function useKioskPages(query: Query) {
	return useInfiniteQuery({
		queryKey: kioskKeys.list({ ...query, pages: true }),
		queryFn: ({ pageParam }) =>
			kiosksApi.kiosks.list({
				...query,
				limit: KIOSKS_PAGE_SIZE,
				cursor: pageParam ?? undefined,
			}),
		initialPageParam: null as string | null,
		getNextPageParam: (last) => last.nextCursor,
		placeholderData: keepPreviousData,
		refetchInterval: KIOSKS_REFRESH_MS,
	});
}

/** Kiosks of one store (selects of the simulation and the layout editor). */
export function useStoreKiosks(storeId: string | undefined) {
	return useQuery({
		queryKey: kioskKeys.list({ storeId: storeId ?? "", limit: 100 }),
		queryFn: () =>
			kiosksApi.kiosks.list({
				storeId: storeId ?? "",
				limit: 100,
				sort: "name:asc",
			}),
		enabled: Boolean(storeId),
	});
}

export function useKiosksSummary() {
	return useQuery({
		queryKey: kioskKeys.summary(),
		queryFn: () => kiosksApi.kiosks.summary(),
		refetchInterval: KIOSKS_REFRESH_MS,
	});
}

export function useKiosk(id: string | undefined) {
	return useQuery({
		queryKey: kioskKeys.detail(id ?? ""),
		queryFn: () => kiosksApi.kiosks.get(id as string),
		enabled: Boolean(id),
	});
}

export function useInstallation(id: string, enabled = true) {
	return useQuery({
		queryKey: kioskKeys.installation(id),
		queryFn: () => kiosksApi.stations.installation(id),
		enabled,
	});
}

export function useKioskLayout(
	storeId: string | undefined,
	kioskId?: string | null,
) {
	return useQuery({
		queryKey: kioskKeys.layout(storeId ?? "", kioskId),
		queryFn: () => kiosksApi.layouts.get(storeId as string, kioskId),
		enabled: Boolean(storeId),
	});
}

function useInvalidateKiosks() {
	const client = useQueryClient();
	return () => client.invalidateQueries({ queryKey: kioskKeys.all });
}

export function useCreateKiosk() {
	const invalidate = useInvalidateKiosks();
	return useMutation({
		mutationFn: (input: KioskInput) => kiosksApi.kiosks.create(input),
		onSuccess: invalidate,
	});
}

export function useUpdateKiosk(id: string) {
	const invalidate = useInvalidateKiosks();
	return useMutation({
		mutationFn: (input: KioskPatch) => kiosksApi.kiosks.update(id, input),
		onSuccess: invalidate,
	});
}

export function useActivateKiosk() {
	const invalidate = useInvalidateKiosks();
	return useMutation({
		mutationFn: (input: {
			id: string;
			plan: LicensePlan;
			paymentMethod: PaymentMethod;
		}) =>
			kiosksApi.kiosks.activate(input.id, {
				plan: input.plan,
				paymentMethod: input.paymentMethod,
			}),
		onSuccess: invalidate,
	});
}

export function useChangeKioskStatus() {
	const invalidate = useInvalidateKiosks();
	return useMutation({
		mutationFn: (input: { id: string; status: "active" | "inactive" }) =>
			kiosksApi.kiosks.changeStatus(input.id, input.status),
		onSuccess: invalidate,
	});
}

export function useDeleteKiosk() {
	const invalidate = useInvalidateKiosks();
	return useMutation({
		mutationFn: (id: string) => kiosksApi.kiosks.delete(id),
		onSuccess: invalidate,
	});
}

export function useGeneratePairingCode() {
	return useMutation({
		mutationFn: (id: string) => kiosksApi.stations.pairingCode(id),
	});
}

export function useReleaseInstallation() {
	const invalidate = useInvalidateKiosks();
	return useMutation({
		mutationFn: (id: string) => kiosksApi.stations.release(id),
		onSuccess: invalidate,
	});
}

export function useSaveLayout() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (input: LayoutSaveInput) => kiosksApi.layouts.save(input),
		onSuccess: () => client.invalidateQueries({ queryKey: kioskKeys.layouts }),
	});
}

export function useUploadLogo() {
	return useMutation({
		mutationFn: (file: File) => kiosksApi.uploadLogo(file),
	});
}
