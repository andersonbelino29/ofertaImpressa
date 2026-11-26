import { describe, expect, it } from "bun:test";
import {
	promotionEnableSchema,
	promotionItemInputSchema,
	promotionPublishSchema,
	promotionUpdateSchema,
} from "./promotion.schemas";

const STORE = "0190a000-0000-7000-8000-000000000001";
const item = { description: " Pão ", category: "padaria", priceCents: 100 };

describe("promotion schemas", () => {
	it("normalizes an item: empty sku → null, unit upper case or UN", () => {
		expect(
			promotionItemInputSchema.parse({
				...item,
				sku: " ",
				originalDescription: undefined,
			}),
		).toEqual({
			description: "Pão",
			category: "padaria",
			priceCents: 100,
			sku: null,
			originalDescription: null,
			unit: "UN",
		});
		expect(promotionItemInputSchema.parse({ ...item, unit: " kg " }).unit).toBe(
			"KG",
		);
	});

	it("dedupes stores and defaults the source", () => {
		const parsed = promotionPublishSchema.parse({
			storeIds: [STORE, STORE],
			name: "Ofertas",
			startsOn: "2026-09-16",
			endsOn: "2026-09-16",
			items: [item],
		});
		expect(parsed.storeIds).toEqual([STORE]);
		expect(parsed.source).toBe("manual");
	});

	it("defaults replicas to none and dedupes them", () => {
		const base = {
			name: "Ofertas",
			startsOn: "2026-09-16",
			endsOn: "2026-09-17",
			items: [item],
		};
		expect(promotionUpdateSchema.parse(base).replicateToStoreIds).toEqual([]);
		expect(
			promotionUpdateSchema.parse({
				...base,
				replicateToStoreIds: [STORE, STORE],
			}).replicateToStoreIds,
		).toEqual([STORE]);
	});

	it.each<[Record<string, unknown>, boolean]>([
		[{ startsOn: "2026-09-16", endsOn: "2026-09-16" }, true],
		[{ startsOn: "2026-09-17", endsOn: "2026-09-16" }, false],
		[{ startsOn: "16/09/2026", endsOn: "2026-09-16" }, false],
		[{ startsOn: "2026-09-16" }, false],
	])("enable %p valid = %p", (input, valid) => {
		expect(promotionEnableSchema.safeParse(input).success).toBe(valid);
	});
});
