"use client";

import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { Query } from "@/lib/api/api-client";
import type { CampaignInputBody, MessageCampaign } from "../model/types";
import { campaignsApi } from "./campaigns-api";
import { campaignKeys } from "./query-keys";

const api = campaignsApi;

export function useCampaignsPage(query: Query) {
	return useQuery({
		queryKey: campaignKeys.list(query),
		queryFn: () => api.list(query),
		placeholderData: keepPreviousData,
	});
}

export function useCampaignsSummary() {
	return useQuery({
		queryKey: campaignKeys.summary(),
		queryFn: () => api.summary(),
	});
}

export function useCampaign(id: string) {
	return useQuery({
		queryKey: campaignKeys.detail(id),
		queryFn: () => api.get(id),
	});
}

/** crm lists for the "Lista" select and the table's list column. */
export function useContactListOptions() {
	return useQuery({
		queryKey: campaignKeys.contactLists(),
		queryFn: () => api.contactLists(),
		staleTime: 60_000,
	});
}

/** Every write refreshes lists, cards and the campaign's detail (and contacts' conversations). */
function useInvalidateCampaigns() {
	const client = useQueryClient();
	return (campaign?: MessageCampaign) => {
		if (campaign)
			client.setQueryData(campaignKeys.detail(campaign.id), campaign);
		return Promise.all([
			client.invalidateQueries({ queryKey: campaignKeys.all }),
			client.invalidateQueries({ queryKey: ["crm"] }),
		]);
	};
}

export function useSaveCampaign() {
	const invalidate = useInvalidateCampaigns();
	return useMutation({
		mutationFn: (args: { id?: string; input: CampaignInputBody }) =>
			args.id ? api.update(args.id, args.input) : api.create(args.input),
		onSuccess: (campaign) => invalidate(campaign),
	});
}

export function useScheduleCampaign() {
	const invalidate = useInvalidateCampaigns();
	return useMutation({
		mutationFn: (args: { id: string; scheduledAt: string }) =>
			api.schedule(args.id, args.scheduledAt),
		onSuccess: (campaign) => invalidate(campaign),
	});
}

export function useSendCampaign() {
	const invalidate = useInvalidateCampaigns();
	return useMutation({
		mutationFn: (id: string) => api.send(id),
		onSuccess: (campaign) => invalidate(campaign),
	});
}

export function useCancelCampaign() {
	const invalidate = useInvalidateCampaigns();
	return useMutation({
		mutationFn: (id: string) => api.cancel(id),
		onSuccess: (campaign) => invalidate(campaign),
	});
}

export function useDeleteCampaign() {
	const invalidate = useInvalidateCampaigns();
	return useMutation({
		mutationFn: (id: string) => api.delete(id),
		onSuccess: () => invalidate(),
	});
}

export function useCampaignCopy() {
	return useMutation({ mutationFn: (context: string) => api.copy(context) });
}
