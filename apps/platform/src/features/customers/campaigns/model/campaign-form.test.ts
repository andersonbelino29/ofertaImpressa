import { describe, expect, it } from "vitest";
import { campaign, LIST_A, STORE_A } from "../testing";
import {
	ALL_CONTACTS,
	campaignFormOf,
	campaignFormSchema,
	emptyCampaignForm,
	NO_TEMPLATE,
	scheduledAtOf,
	toCampaignInput,
} from "./campaign-form";

const schema = campaignFormSchema({
	required: "obrigatório",
	nameMax: "nome",
	bodyMax: "corpo",
});

describe("campaign form", () => {
	it("starts empty for every store and contact", () => {
		expect(emptyCampaignForm()).toEqual({
			name: "",
			storeId: "all",
			listId: ALL_CONTACTS,
			body: "",
			templateId: NO_TEMPLATE,
			scheduledAt: "",
			aiGenerated: false,
		});
	});

	it("validates name and message", () => {
		const result = schema.safeParse({
			...emptyCampaignForm(),
			name: " ",
			body: "x".repeat(4097),
		});
		expect(result.success).toBe(false);
		expect(result.error?.issues.map((i) => [i.path[0], i.message])).toEqual([
			["name", "obrigatório"],
			["body", "corpo"],
		]);
		expect(
			schema.safeParse({
				...emptyCampaignForm(),
				name: "x".repeat(121),
				body: "a",
			}).error?.issues[0]?.message,
		).toBe("nome");
	});

	it("maps form values to the API input and back", () => {
		const values = {
			...emptyCampaignForm(),
			name: " Quinta ",
			body: " Oi ",
			storeId: STORE_A,
			listId: LIST_A,
			aiGenerated: true,
		};
		expect(toCampaignInput(values)).toEqual({
			name: "Quinta",
			body: "Oi",
			storeId: STORE_A,
			listId: LIST_A,
			templateId: null,
			aiGenerated: true,
		});
		expect(toCampaignInput(emptyCampaignForm())).toMatchObject({
			storeId: null,
			listId: null,
		});
		expect(
			campaignFormOf(
				campaign({ storeId: null, scheduledAt: "2026-11-10T18:30:00.000Z" }),
			),
		).toMatchObject({
			storeId: "all",
			listId: ALL_CONTACTS,
			scheduledAt: "2026-11-10T15:30",
		});
		expect(campaignFormOf(campaign({ listId: LIST_A })).listId).toBe(LIST_A);
		expect(scheduledAtOf({ scheduledAt: "2026-11-10T15:30" })).toBe(
			"2026-11-10T18:30:00.000Z",
		);
		expect(scheduledAtOf({ scheduledAt: "" })).toBeNull();
	});
});
