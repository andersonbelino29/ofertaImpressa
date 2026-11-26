import { describe, expect, it } from "bun:test";
import {
	promotionFilterOf,
	promotionListQuerySchema,
	toPromotionListItemResponse,
	toPromotionResponse,
} from "./promotions.schemas";

const at = new Date("2026-09-16T12:00:00.000Z");
const base = {
	id: "0190a000-0000-7000-8000-000000000001",
	organizationId: "o",
	storeId: "0190a000-0000-7000-8000-000000000002",
	groupId: "0190a000-0000-7000-8000-000000000003",
	name: "Oferta",
	startsOn: "2026-09-16",
	endsOn: "2026-09-17",
	enabled: false,
	disabledAt: at,
	source: "manual" as const,
	externalCode: null,
	approval: "approved" as const,
	createdAt: at,
	updatedAt: at,
	status: "inactive" as const,
	store: null,
};

describe("promotion HTTP schemas", () => {
	it("maps the query to the filter", () => {
		const query = promotionListQuerySchema.parse({
			tab: "active",
			storeId: "0190a000-0000-7000-8000-000000000002",
			search: "",
		});
		expect(promotionFilterOf(query)).toEqual({
			tab: "active",
			storeIds: ["0190a000-0000-7000-8000-000000000002"],
			search: undefined,
		});
		expect(query.limit).toBe(20);
	});

	it("maps dates to ISO strings and counts items", () => {
		expect(
			toPromotionListItemResponse({ ...base, itemCount: 3 }),
		).toMatchObject({
			disabledAt: "2026-09-16T12:00:00.000Z",
			createdAt: "2026-09-16T12:00:00.000Z",
			itemCount: 3,
		});
		const full = toPromotionResponse({
			...base,
			disabledAt: null,
			items: [
				{
					position: 0,
					sku: null,
					originalDescription: null,
					description: "X",
					category: "outros",
					priceCents: 1,
					unit: "UN",
				},
			],
		});
		expect(full.disabledAt).toBeNull();
		expect(full.itemCount).toBe(1);
		expect(full).not.toHaveProperty("organizationId");
	});
});
