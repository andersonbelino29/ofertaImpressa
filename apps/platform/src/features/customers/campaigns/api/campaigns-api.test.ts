import { describe, expect, it } from "vitest";
import { list, mockFetch, ok } from "@/testing/fetch-mock";
import { CAMPAIGN_ID, campaign, LISTS, SUMMARY } from "../testing";
import { createCampaignsApi } from "./campaigns-api";
import { campaignKeys } from "./query-keys";

const noContent = () => new Response(null, { status: 204 });
const path = `/v1/message-campaigns/${CAMPAIGN_ID}`;

describe("campaignsApi", () => {
	it("lists with CSV filters and returns the page", async () => {
		const api = mockFetch({
			"GET /v1/message-campaigns": () => list([campaign()], "next"),
		});
		const page = await createCampaignsApi().list({
			status: ["draft", "scheduled"],
			search: "carne",
		});
		expect(page).toEqual({ items: [campaign()], nextCursor: "next" });
		const sent = api.requests[0];
		expect(sent?.url.searchParams.get("status")).toBe("draft,scheduled");
		expect(sent?.url.searchParams.get("search")).toBe("carne");
		expect(sent?.headers.get("traceparent")).toBeTruthy();
		expect(sent?.headers.get("x-request-id")).toBeTruthy();
	});

	it("reads the summary, one campaign and the contact lists", async () => {
		const api = mockFetch({
			"GET /v1/message-campaigns/summary": () => ok(SUMMARY),
			[`GET ${path}`]: () => ok(campaign()),
			"GET /v1/contact-lists": () => list(LISTS),
		});
		const campaigns = createCampaignsApi();
		expect(await campaigns.summary()).toEqual(SUMMARY);
		expect((await campaigns.get(CAMPAIGN_ID)).name).toBe("Quinta da Carne");
		expect(await campaigns.contactLists()).toEqual(LISTS);
		expect(
			api.last("GET", /contact-lists/)?.url.searchParams.get("limit"),
		).toBe("100");
	});

	it("sends every write with its body", async () => {
		const api = mockFetch({
			"POST /v1/message-campaigns": () => ok(campaign()),
			[`PATCH ${path}`]: () => ok(campaign({ name: "Outro" })),
			[`POST ${path}/schedule`]: () => ok(campaign({ status: "scheduled" })),
			[`POST ${path}/cancel`]: () => ok(campaign({ status: "canceled" })),
			[`POST ${path}/send`]: () =>
				ok(campaign({ status: "sent", recipientsCount: 3 })),
			[`DELETE ${path}`]: noContent,
			"POST /v1/message-campaigns/copy": () => ok({ body: "*Copy*" }),
		});
		const campaigns = createCampaignsApi();
		const input = {
			name: "Quinta",
			storeId: null,
			listId: null,
			body: "Oi",
			templateId: null,
			aiGenerated: false,
		};
		await campaigns.create(input);
		expect(api.last("POST", /message-campaigns$/)?.body).toEqual(input);
		expect((await campaigns.update(CAMPAIGN_ID, { name: "Outro" })).name).toBe(
			"Outro",
		);
		await campaigns.schedule(CAMPAIGN_ID, "2026-11-11T12:00:00.000Z");
		expect(api.last("POST", /schedule$/)?.body).toEqual({
			scheduledAt: "2026-11-11T12:00:00.000Z",
		});
		expect((await campaigns.cancel(CAMPAIGN_ID)).status).toBe("canceled");
		expect((await campaigns.send(CAMPAIGN_ID)).recipientsCount).toBe(3);
		await campaigns.delete(CAMPAIGN_ID);
		expect(await campaigns.copy("contexto")).toEqual({ body: "*Copy*" });
		expect(api.last("POST", /copy$/)?.body).toEqual({ context: "contexto" });
	});

	it("keys queries under communication", () => {
		expect(campaignKeys.list({ a: 1 })).toEqual([
			"communication",
			"message-campaigns",
			"list",
			{ a: 1 },
		]);
		expect(campaignKeys.summary()[2]).toBe("summary");
		expect(campaignKeys.detail("x")[3]).toBe("x");
		expect(campaignKeys.contactLists()).toEqual([
			"communication",
			"contact-list-options",
		]);
	});
});
