import { describe, expect, it } from "bun:test";
import {
	connectSessionSchema,
	templateParamsSchema,
	toStatusResponse,
	toTemplateResponse,
	webhookParamsSchema,
} from "./whatsapp.schemas";

const at = new Date("2026-11-10T12:00:00.000Z");

describe("toStatusResponse", () => {
	it("serializes the connection date, or null when never connected", () => {
		const base = {
			configured: true,
			status: "connected" as const,
			mode: "coexistence" as const,
			phoneNumber: "+5511999990000",
		};
		expect(toStatusResponse({ ...base, connectedAt: at })).toEqual({
			...base,
			connectedAt: at.toISOString(),
		});
		expect(
			toStatusResponse({ ...base, connectedAt: null }).connectedAt,
		).toBeNull();
	});
});

describe("toTemplateResponse", () => {
	it("exposes the template without organization or external ids", () => {
		expect(
			toTemplateResponse({
				id: "0190a000-0000-7000-8000-000000000001",
				organizationId: "o",
				name: "quinta_da_carne",
				language: "pt_BR",
				category: "marketing",
				status: "approved",
				body: "Olá [NOME]",
				variables: ["name"],
				createdAt: at,
				updatedAt: at,
			}),
		).toEqual({
			id: "0190a000-0000-7000-8000-000000000001",
			name: "quinta_da_carne",
			language: "pt_BR",
			category: "marketing",
			status: "approved",
			body: "Olá [NOME]",
			createdAt: at.toISOString(),
			updatedAt: at.toISOString(),
		});
	});
});

describe("params and session schemas", () => {
	it("requires a uuid id and a long enough webhook token", () => {
		expect(templateParamsSchema.safeParse({ id: "x" }).success).toBe(false);
		expect(webhookParamsSchema.safeParse({ token: "short" }).success).toBe(
			false,
		);
		expect(
			webhookParamsSchema.safeParse({ token: "a".repeat(16) }).success,
		).toBe(true);
	});

	it("describes the popup session", () => {
		expect(
			connectSessionSchema.safeParse({
				publishableKey: "pk",
				mode: "normal",
				webhookUrl: "https://x/y",
				metadata: { organizationId: "0190a000-0000-7000-8000-000000000001" },
			}).success,
		).toBe(true);
	});
});
