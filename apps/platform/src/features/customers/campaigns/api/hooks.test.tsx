import type { QueryClient } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok } from "@/testing/fetch-mock";
import { createTestQueryClient, Providers } from "@/testing/render";
import { CAMPAIGN_ID, campaign, LISTS, SUMMARY } from "../testing";
import {
	useCampaign,
	useCampaignCopy,
	useCampaignsPage,
	useCampaignsSummary,
	useCancelCampaign,
	useContactListOptions,
	useDeleteCampaign,
	useSaveCampaign,
	useScheduleCampaign,
	useSendCampaign,
} from "./hooks";
import { campaignKeys } from "./query-keys";

function setup() {
	const client: QueryClient = createTestQueryClient();
	const invalidate = vi.spyOn(client, "invalidateQueries");
	const wrapper = ({ children }: { children: ReactNode }) => (
		<Providers client={client}>{children}</Providers>
	);
	return { client, invalidate, wrapper };
}

const path = `/v1/message-campaigns/${CAMPAIGN_ID}`;
const input = {
	name: "Q",
	storeId: null,
	listId: null,
	body: "Oi",
	templateId: null,
	aiGenerated: false,
};

describe("campaign hooks", () => {
	it("load the list, the summary, one campaign and the lists", async () => {
		mockFetch({
			"GET /v1/message-campaigns": () => list([campaign()]),
			"GET /v1/message-campaigns/summary": () => ok(SUMMARY),
			[`GET ${path}`]: () => ok(campaign()),
			"GET /v1/contact-lists": () => list(LISTS),
		});
		const { wrapper } = setup();
		const { result } = renderHook(
			() => ({
				page: useCampaignsPage({ limit: 10 }),
				summary: useCampaignsSummary(),
				detail: useCampaign(CAMPAIGN_ID),
				lists: useContactListOptions(),
			}),
			{ wrapper },
		);
		await waitFor(() => expect(result.current.lists.data).toEqual(LISTS));
		await waitFor(() =>
			expect(result.current.detail.data?.id).toBe(CAMPAIGN_ID),
		);
		expect(result.current.page.data?.items).toHaveLength(1);
		expect(result.current.summary.data).toEqual(SUMMARY);
	});

	it("writes refresh campaigns and contacts, and cache the returned campaign", async () => {
		mockFetch({
			"POST /v1/message-campaigns": () => ok(campaign()),
			[`PATCH ${path}`]: () => ok(campaign({ name: "Editada" })),
			[`POST ${path}/schedule`]: () => ok(campaign({ status: "scheduled" })),
			[`POST ${path}/send`]: () => ok(campaign({ status: "sent" })),
			[`POST ${path}/cancel`]: () => ok(campaign({ status: "canceled" })),
			[`DELETE ${path}`]: () => new Response(null, { status: 204 }),
			"POST /v1/message-campaigns/copy": () => ok({ body: "Copy" }),
		});
		const { client, invalidate, wrapper } = setup();
		const { result } = renderHook(
			() => ({
				save: useSaveCampaign(),
				schedule: useScheduleCampaign(),
				send: useSendCampaign(),
				cancel: useCancelCampaign(),
				remove: useDeleteCampaign(),
				copy: useCampaignCopy(),
			}),
			{ wrapper },
		);
		await act(async () => {
			await result.current.save.mutateAsync({ input });
			await result.current.save.mutateAsync({ id: CAMPAIGN_ID, input });
		});
		expect(client.getQueryData(campaignKeys.detail(CAMPAIGN_ID))).toMatchObject(
			{
				name: "Editada",
			},
		);
		await act(async () => {
			await result.current.schedule.mutateAsync({
				id: CAMPAIGN_ID,
				scheduledAt: "x",
			});
			await result.current.send.mutateAsync(CAMPAIGN_ID);
			await result.current.cancel.mutateAsync(CAMPAIGN_ID);
			await result.current.remove.mutateAsync(CAMPAIGN_ID);
		});
		expect(invalidate).toHaveBeenCalledWith({ queryKey: campaignKeys.all });
		expect(invalidate).toHaveBeenCalledWith({ queryKey: ["crm"] });
		await act(async () => {
			expect(await result.current.copy.mutateAsync("ctx")).toEqual({
				body: "Copy",
			});
		});
	});
});
