import { describe, expect, it } from "bun:test";
import { toOpsOrganizationResponse } from "./ops-organizations.schemas";

describe("toOpsOrganizationResponse", () => {
	it("serializes dates and keeps nulls", () => {
		const at = new Date("2026-11-10T12:00:00.000Z");
		expect(
			toOpsOrganizationResponse({
				id: "0190a000-0000-7000-8000-000000000001",
				name: "Mercado",
				slug: "mercado",
				createdAt: at,
				ownerEmail: "a@b.com",
				ownerName: "Ana",
				plan: "trial",
				status: "trialing",
				trialEndsAt: at,
				subscriptionUpdatedAt: null,
			}),
		).toEqual({
			id: "0190a000-0000-7000-8000-000000000001",
			name: "Mercado",
			slug: "mercado",
			createdAt: at.toISOString(),
			ownerEmail: "a@b.com",
			ownerName: "Ana",
			plan: "trial",
			status: "trialing",
			trialEndsAt: at.toISOString(),
			subscriptionUpdatedAt: null,
		});
	});
});
