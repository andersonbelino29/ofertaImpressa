import { describe, expect, it } from "bun:test";
import {
	toCampaign,
	toMessage,
	toWelcome,
	toWhatsappConnection,
	toWhatsappTemplate,
} from "./mappers";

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
			externalId: null,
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
			templateId: null,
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
		const connection = {
			organizationId: "o",
			mode: "normal" as const,
			status: "connected" as const,
			connectionId: "c1",
			phoneNumber: "+5511999999999",
			webhookTokenHash: "h",
			connectedAt: at,
			createdAt: at,
			updatedAt: at,
		};
		expect(toWhatsappConnection(connection)).toEqual(connection);
		const template = {
			id: "t",
			organizationId: "o",
			name: "oferta",
			language: "pt_BR",
			category: "marketing" as const,
			status: "approved" as const,
			body: "Oi [NOME]",
			variables: ["name" as const],
			createdAt: at,
			updatedAt: at,
		};
		const mapped = toWhatsappTemplate(template);
		expect(mapped).toEqual(template);
		expect(mapped.variables).not.toBe(template.variables);
	});
});
