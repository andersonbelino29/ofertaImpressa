import { describe, expect, it } from "bun:test";
import { toMessageResponse } from "./conversations.schemas";

describe("toMessageResponse", () => {
	it("exposes only the conversation fields", () => {
		const at = new Date("2026-11-10T12:00:00.000Z");
		expect(
			toMessageResponse({
				id: "m",
				organizationId: "o",
				contactId: "c",
				storeId: "s",
				direction: "outbound",
				kind: "campaign",
				campaignId: "x",
				body: "Oi",
				status: "sent",
				aiGenerated: true,
				externalId: "wamid.1",
				createdAt: at,
			}),
		).toEqual({
			id: "m",
			direction: "outbound",
			kind: "campaign",
			body: "Oi",
			status: "sent",
			aiGenerated: true,
			createdAt: at.toISOString(),
		});
	});
});
