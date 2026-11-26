"use client";

import type { ErpImportProgress } from "@offer-hub/promotions";
import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";
import type { Query } from "@/lib/api/api-client";
import type { PublishInput, UpdateInput } from "../model/types";
import { promotionsApi } from "./promotions-api";
import { promotionKeys } from "./query-keys";

const api = promotionsApi;

/** The list refreshes every 60 s (statuses change with the date). */
export const REFRESH_MS = 60_000;

export function usePromotions(query: Query) {
	return useQuery({
		queryKey: promotionKeys.list(query),
		queryFn: () => api.list(query),
		placeholderData: keepPreviousData,
		refetchInterval: REFRESH_MS,
	});
}

export function usePromotionsSummary(query: Query) {
	return useQuery({
		queryKey: promotionKeys.summary(query),
		queryFn: () => api.summary(query),
		placeholderData: keepPreviousData,
		refetchInterval: REFRESH_MS,
	});
}

export function usePromotion(id: string) {
	return useQuery({
		queryKey: promotionKeys.detail(id),
		queryFn: () => api.get(id),
	});
}

function useInvalidatePromotions() {
	const client = useQueryClient();
	return () => client.invalidateQueries({ queryKey: promotionKeys.all });
}

export function usePublishPromotion() {
	const invalidate = useInvalidatePromotions();
	return useMutation({
		mutationFn: (input: PublishInput) => api.publish(input),
		onSuccess: invalidate,
	});
}

export function useUpdatePromotion(id: string) {
	const invalidate = useInvalidatePromotions();
	return useMutation({
		mutationFn: (input: UpdateInput) => api.update(id, input),
		onSuccess: invalidate,
	});
}

export function useDisablePromotion() {
	const invalidate = useInvalidatePromotions();
	return useMutation({
		mutationFn: (id: string) => api.disable(id),
		onSuccess: invalidate,
	});
}

export function useEnablePromotion() {
	const invalidate = useInvalidatePromotions();
	return useMutation({
		mutationFn: (args: { id: string; startsOn: string; endsOn: string }) =>
			api.enable(args.id, { startsOn: args.startsOn, endsOn: args.endsOn }),
		onSuccess: invalidate,
	});
}

export function useApprovePromotion() {
	const invalidate = useInvalidatePromotions();
	return useMutation({
		mutationFn: (id: string) => api.approve(id),
		onSuccess: invalidate,
	});
}

export function useDeletePromotion() {
	const invalidate = useInvalidatePromotions();
	return useMutation({
		mutationFn: (id: string) => api.delete(id),
		onSuccess: invalidate,
	});
}

export function useImportSpreadsheet() {
	return useMutation({
		mutationFn: (file: File) => api.importSpreadsheet(file),
	});
}

export function useImportReport() {
	return useMutation({ mutationFn: (file: File) => api.importReport(file) });
}

export function useImportSysmo(
	onProgress?: (event: ErpImportProgress) => void,
) {
	const progress = useRef(onProgress);
	progress.current = onProgress;
	return useMutation({
		mutationFn: (period: { from: string; to: string }) =>
			api.importSysmo(period, (event) => progress.current?.(event)),
	});
}
