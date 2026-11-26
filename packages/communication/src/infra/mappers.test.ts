import { describe, expect, it } from "bun:test";
import { toCampaign, toMessage, toWelcome } from "./mappers";

const at = new Date("2026-11-01T12:00:00.000Z");

describe("mappers", () => {
	it("copy rows into domain objects", () => {
		const welcome = {
			organizationId: "o",
			storeId: "s",
			body: "Oi",
			updatedAt: at,
		};
		expect(toWelcome(welcome)).toEqual(welcome);
		const message = {
			id: "m",
			organizationId: "o",
			contactId: "c",
			storeId: "s",
			direction: "outbound" as const,
			kind: "manual" as const,
			campaignId: null,
			body: "Oi",
			status: "queued" as const,
			aiGenerated: false,
			createdAt: at,
		};
		expect(toMessage(message)).toEqual(message);
		const campaign = {
			id: "c",
			organizationId: "o",
			name: "n",
			storeId: null,
			listId: null,
			body: "b",
			status: "draft" as const,
			aiGenerated: false,
			scheduledAt: null,
			sentAt: null,
			recipientsCount: 0,
			createdAt: at,
			updatedAt: at,
		};
		expect(toCampaign(campaign)).not.toBe(campaign);
		expect(toCampaign(campaign)).toEqual(campaign);
	});
});
