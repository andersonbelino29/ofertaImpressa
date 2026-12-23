import { describe, expect, it } from "bun:test";
import {
	campaignFilterOf,
	campaignListQuerySchema,
	campaignSort,
	toCampaignResponse,
} from "./message-campaigns.schemas";

const at = new Date("2026-11-10T12:00:00.000Z");
const STORE = "0190a000-0000-7000-8000-0000000000a1";

describe("message campaign HTTP schemas", () => {
	it("parses filters as CSV and defaults the sort", () => {
		const query = campaignListQuerySchema.parse({
			status: "draft,scheduled",
			storeId: STORE,
			search: "",
		});
		expect(campaignFilterOf(query)).toEqual({
			search: undefined,
			status: ["draft", "scheduled"],
			storeIds: [STORE],
		});
		expect(campaignSort.parse(undefined)).toEqual({
			field: "createdAt",
			direction: "desc",
		});
		expect(campaignListQuerySchema.safeParse({ status: "lost" }).success).toBe(
			false,
		);
	});

	it("maps dates to ISO strings and keeps nulls", () => {
		const campaign = {
			id: "c",
			organizationId: "o",
			name: "Quinta",
			storeId: null,
			listId: null,
			body: "Oi",
			status: "sent" as const,
			aiGenerated: true,
			scheduledAt: null,
			sentAt: at,
			recipientsCount: 3,
			templateId: null,
			createdAt: at,
			updatedAt: at,
		};
		expect(toCampaignResponse(campaign)).toEqual({
			id: "c",
			name: "Quinta",
			storeId: null,
			listId: null,
			body: "Oi",
			status: "sent",
			aiGenerated: true,
			scheduledAt: null,
			sentAt: at.toISOString(),
			recipientsCount: 3,
			templateId: null,
			createdAt: at.toISOString(),
			updatedAt: at.toISOString(),
		});
	});
});
