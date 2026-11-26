import { describe, expect, it } from "bun:test";
import {
	cleanPromotionName,
	postProcessReport,
	type RawReportPromotion,
} from "./erp-report";

describe("cleanPromotionName", () => {
	it.each<[string | null | undefined, string]>([
		["1964 - PADARIA 16/09/2026", "PADARIA 16/09"],
		["  12-AÇOUGUE  ", "AÇOUGUE"],
		["OFERTAS 01/10/2026 A 05/10/2026", "OFERTAS 01/10 A 05/10"],
		["FIM DE SEMANA", "FIM DE SEMANA"],
		["2026 ANIVERSARIO", "2026 ANIVERSARIO"],
		[null, ""],
		[undefined, ""],
	])("%p → %p", (value, expected) => {
		expect(cleanPromotionName(value)).toBe(expected);
	});
});

const item = (
	overrides: Partial<RawReportPromotion["items"][number]> = {},
) => ({
	sku: "123",
	originalDescription: "PAO FRANCES KG",
	displayDescription: "Pão Francês",
	category: "Padaria",
	price: 12.99,
	unit: "kg",
	...overrides,
});

describe("postProcessReport", () => {
	it("keeps clean promotions with their items", () => {
		expect(
			postProcessReport([
				{
					name: "1964 - PADARIA 16/09/2026",
					startDate: "2026-09-16",
					endDate: "2026-09-18",
					items: [item()],
				},
			]),
		).toEqual([
			{
				name: "PADARIA 16/09",
				startsOn: "2026-09-16",
				endsOn: "2026-09-18",
				items: [
					{
						sku: "123",
						originalDescription: "PAO FRANCES KG",
						description: "Pão Francês",
						category: "padaria",
						priceCents: 1299,
						unit: "KG",
					},
				],
			},
		]);
	});

	it.each<
		[
			string,
			Partial<RawReportPromotion["items"][number]>,
			Record<string, unknown>,
		]
	>([
		[
			"category outside the list → Outros",
			{ category: "Eletro" },
			{ category: "outros" },
		],
		["missing category → Outros", { category: null }, { category: "outros" }],
		["missing unit → UN", { unit: null }, { unit: "UN" }],
		[
			"missing display → original",
			{ displayDescription: "" },
			{ description: "PAO FRANCES KG" },
		],
		["missing sku → null", { sku: undefined }, { sku: null }],
		["price as text", { price: "12,99" }, { priceCents: 1299 }],
	])("%s", (_, overrides, expected) => {
		const [promotion] = postProcessReport([
			{
				name: "A",
				startDate: "2026-09-16",
				endDate: "2026-09-16",
				items: [item(overrides)],
			},
		]);
		expect(promotion?.items[0]).toMatchObject(expected);
	});

	it("drops items without description or price, then empty promotions", () => {
		const result = postProcessReport([
			{
				name: "BOM",
				startDate: "16/09/2026",
				endDate: "",
				items: [
					item({ originalDescription: " " }),
					item({ price: 0 }),
					item({ price: null }),
					item({ sku: "ok" }),
				],
			},
			{
				name: "VAZIA",
				startDate: "2026-09-16",
				endDate: "2026-09-16",
				items: [item({ price: -1 })],
			},
			{
				name: " 99 - ",
				startDate: "2026-09-16",
				endDate: "2026-09-16",
				items: [item()],
			},
			{
				name: "SEM ITENS",
				startDate: "",
				endDate: "",
				items: undefined as never,
			},
		]);
		expect(result).toHaveLength(1);
		expect(result[0]).toMatchObject({ name: "BOM", startsOn: "", endsOn: "" });
		expect(result[0]?.items.map((i) => i.sku)).toEqual(["ok"]);
	});
});
