import { describe, expect, it } from "bun:test";
import { toItemRows, toPromotion, toPromotionItem } from "./mappers";

const at = new Date("2026-09-16T12:00:00.000Z");

describe("mappers", () => {
	it("maps a promotion row without extra columns", () => {
		const row = {
			id: "p",
			organizationId: "o",
			storeId: "s",
			groupId: "g",
			name: "N",
			startsOn: "2026-09-16",
			endsOn: "2026-09-17",
			enabled: true,
			disabledAt: null,
			source: "manual" as const,
			externalCode: null,
			approval: "approved" as const,
			createdAt: at,
			updatedAt: at,
			extra: 1,
		};
		expect(toPromotion(row)).not.toHaveProperty("extra");
		expect(toPromotion(row).groupId).toBe("g");
	});

	it("maps items both ways", () => {
		const item = {
			position: 0,
			sku: null,
			originalDescription: "X",
			description: "Y",
			category: "outros" as const,
			priceCents: 10,
			unit: "UN",
		};
		const [row] = toItemRows("o", "p", [item]);
		expect(row).toEqual({ organizationId: "o", promotionId: "p", ...item });
		expect(
			toPromotionItem({
				...item,
				id: "i",
				organizationId: "o",
				promotionId: "p",
			}),
		).toEqual(item);
	});
});
