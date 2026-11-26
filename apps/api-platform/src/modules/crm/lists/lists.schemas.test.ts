import { describe, expect, it } from "bun:test";
import { memberListQuerySchema, toContactListResponse } from "./lists.schemas";

describe("contact lists HTTP schemas", () => {
	it("serializes a list without the organization", () => {
		const at = new Date("2026-11-10T12:00:00.000Z");
		expect(
			toContactListResponse({
				id: "0190a000-0000-7000-8000-000000000001",
				organizationId: "0190a000-0000-7000-8000-00000000000a",
				name: "VIP",
				description: null,
				archivedAt: null,
				createdAt: at,
				updatedAt: at,
				memberCount: 3,
			}),
		).toEqual({
			id: "0190a000-0000-7000-8000-000000000001",
			name: "VIP",
			description: null,
			memberCount: 3,
			createdAt: at.toISOString(),
			updatedAt: at.toISOString(),
		});
	});

	it("defaults the members page", () => {
		expect(memberListQuerySchema.parse({})).toMatchObject({ limit: 20 });
	});
});
