import { describe, expect, it } from "vitest";
import {
	CAMPAIGN_SORT_DEFAULT,
	campaignHref,
	campaignListQuery,
	editCampaignHref,
} from "./filters";

const params = {
	search: "",
	status: [],
	sort: CAMPAIGN_SORT_DEFAULT,
	size: 10,
	cursor: null,
};

describe("campaignListQuery", () => {
	it("sends only what is set", () => {
		expect(campaignListQuery(params)).toEqual({
			search: undefined,
			status: undefined,
			sort: "createdAt:desc",
			limit: 10,
			cursor: undefined,
		});
	});

	it("keeps filters and an allowed sort, drops an unknown one", () => {
		expect(
			campaignListQuery({
				...params,
				search: " carne ",
				status: ["draft", "sent"],
				sort: "name:asc",
				cursor: "abc",
			}),
		).toEqual({
			search: "carne",
			status: ["draft", "sent"],
			sort: "name:asc",
			limit: 10,
			cursor: "abc",
		});
		expect(campaignListQuery({ ...params, sort: "body:asc" }).sort).toBe(
			"createdAt:desc",
		);
		expect(campaignListQuery({ ...params, sort: "name:up" }).sort).toBe(
			"createdAt:desc",
		);
	});

	it("builds links", () => {
		expect(campaignHref("x")).toBe("/message-campaigns/x");
		expect(editCampaignHref("x")).toBe("/message-campaigns/x?edit=1");
	});
});
