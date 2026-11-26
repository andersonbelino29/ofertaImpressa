import { describe, expect, it } from "bun:test";
import type { ErpProduct, ErpPromotion, ErpStorePrice } from "./erp-connection";
import {
	erpCategory,
	erpPriceCents,
	mapLimited,
	missingProductDescription,
	productsToRead,
	toErpImportedPromotions,
} from "./erp-promotions";

const price = (overrides: Partial<ErpStorePrice> = {}): ErpStorePrice => ({
	storeCode: "1",
	basePrice: 10,
	promoPrice: 0,
	discountPercent: 0,
	packPrice: null,
	...overrides,
});

describe("erpPriceCents", () => {
	it.each([
		["no price for the store", undefined, 0],
		["promotional price", price({ promoPrice: 7.99 }), 799],
		["1 cent", price({ promoPrice: 0.01 }), 1],
		["discount over the regular price", price({ discountPercent: 10 }), 900],
		["discount of 100% is ignored", price({ discountPercent: 100 }), 0],
		["first quantity band", price({ packPrice: 5.5 }), 550],
		["band without price", price({ packPrice: 0 }), 0],
		["nothing promotional", price(), 0],
		[
			"promotional price wins over discount",
			price({ promoPrice: 8, discountPercent: 50 }),
			800,
		],
	])("%s", (_, input, expected) => {
		expect(erpPriceCents(input)).toBe(expected);
	});
});

describe("erpCategory", () => {
	it.each([
		["exact category name", "Açougue", "CARNE X", "acougue"],
		["department keyword", "BEBIDAS ALCOOLICAS", "X", "bebidas"],
		["FLV is hortifruti", "FLV", "X", "hortifruti"],
		["frios", "FRIOS E EMBUTIDOS", "X", "frios_laticinios"],
		["padaria", "PADARIA PROPRIA", "X", "padaria"],
		["limpeza", "LIMPEZA CASEIRA", "X", "limpeza"],
		["doces", "DOCES E SOBREMESAS", "X", "bombonieri"],
		[
			"unknown department → description",
			"LAR / ELETRO",
			"REFR COCA 2L",
			"bebidas",
		],
		["no department → description", null, "PAO FRANCES KG", "padaria"],
		["nothing known → mercearia", null, "ARROZ 5KG", "mercearia"],
	])("%s", (_, department, description, expected) => {
		expect(erpCategory(department, description)).toBe(expected as never);
	});
});

const product = (
	code: string,
	overrides: Partial<ErpProduct> = {},
): ErpProduct => ({
	code,
	description: `REFR COCA ${code}`,
	unit: "un",
	department: "BEBIDAS",
	gtin: null,
	...overrides,
});

const promotion = (overrides: Partial<ErpPromotion> = {}): ErpPromotion => ({
	code: "1279",
	name: "  FEIRINHA   ECONOMIA 17.11 ",
	startsOn: "2026-11-17",
	endsOn: "2026-11-17",
	storeCodes: ["1", "4"],
	items: [
		{
			productCode: "10",
			prices: [
				price({ storeCode: "1", promoPrice: 5.99 }),
				price({ storeCode: "4", promoPrice: 5.99 }),
			],
		},
	],
	...overrides,
});

const STORE_1 = "store-1";
const STORE_4 = "store-4";
const LINKS = [
	{ storeId: STORE_1, code: "1" },
	{ storeId: STORE_4, code: "4" },
];

describe("toErpImportedPromotions", () => {
	it("keeps one entry for stores with the same prices", () => {
		const result = toErpImportedPromotions(
			[promotion()],
			new Map([["10", product("10")]]),
			LINKS,
		);
		expect(result).toEqual([
			{
				externalCode: "1279",
				name: "FEIRINHA ECONOMIA 17.11",
				startsOn: "2026-11-17",
				endsOn: "2026-11-17",
				storeIds: [STORE_1, STORE_4],
				items: [
					{
						sku: "10",
						originalDescription: "REFR COCA 10",
						description: expect.any(String),
						category: "bebidas",
						priceCents: 599,
						unit: "UN",
					},
				],
			},
		]);
	});

	it("splits stores with different prices", () => {
		const result = toErpImportedPromotions(
			[
				promotion({
					items: [
						{
							productCode: "10",
							prices: [
								price({ storeCode: "1", promoPrice: 5.99 }),
								price({ storeCode: "4", promoPrice: 6.49 }),
							],
						},
					],
				}),
			],
			new Map(),
			LINKS,
		);
		expect(result.map((p) => [p.storeIds, p.items[0]?.priceCents])).toEqual([
			[[STORE_1], 599],
			[[STORE_4], 649],
		]);
	});

	it("ignores stores that are not linked and promotions without linked stores", () => {
		const result = toErpImportedPromotions(
			[
				promotion({ storeCodes: ["1", "99"] }),
				promotion({ code: "2", storeCodes: ["99"] }),
			],
			new Map(),
			LINKS,
		);
		expect(result).toHaveLength(1);
		expect(result[0]?.storeIds).toEqual([STORE_1]);
	});

	it("uses the product code when the ERP did not answer the product", () => {
		const [entry] = toErpImportedPromotions([promotion()], new Map(), LINKS);
		expect(entry?.items[0]).toMatchObject({
			sku: "10",
			originalDescription: missingProductDescription("10"),
			unit: "UN",
			category: "mercearia",
		});
	});

	it("drops repeated items, items without price and entries left empty", () => {
		const result = toErpImportedPromotions(
			[
				promotion({
					items: [
						{
							productCode: "10",
							prices: [price({ storeCode: "1", promoPrice: 2 })],
						},
						{
							productCode: "10",
							prices: [price({ storeCode: "1", promoPrice: 3 })],
						},
						{ productCode: "11", prices: [price({ storeCode: "1" })] },
					],
				}),
			],
			new Map(),
			LINKS,
		);
		expect(result).toHaveLength(1);
		expect(result[0]?.storeIds).toEqual([STORE_1]);
		expect(result[0]?.items.map((i) => [i.sku, i.priceCents])).toEqual([
			["10", 200],
		]);
	});

	it("names a promotion without a usable name by its code", () => {
		const [entry] = toErpImportedPromotions(
			[promotion({ name: " a " })],
			new Map(),
			LINKS,
		);
		expect(entry?.name).toBe("Promoção 1279");
	});

	it("uses UN when the product has no unit", () => {
		const [entry] = toErpImportedPromotions(
			[promotion()],
			new Map([["10", product("10", { unit: " " })]]),
			LINKS,
		);
		expect(entry?.items[0]?.unit).toBe("UN");
	});
});

describe("productsToRead", () => {
	it("lists each product once with a linked store code", () => {
		const wanted = productsToRead(
			[
				promotion({ storeCodes: ["99", "4"] }),
				promotion({
					storeCodes: ["1"],
					items: [
						{ productCode: "10", prices: [] },
						{ productCode: "20", prices: [] },
					],
				}),
				promotion({
					storeCodes: ["99"],
					items: [{ productCode: "30", prices: [] }],
				}),
			],
			LINKS,
		);
		expect([...wanted]).toEqual([
			["10", "4"],
			["20", "1"],
		]);
	});
});

describe("mapLimited", () => {
	it("keeps the order and never runs more than the limit at once", async () => {
		let running = 0;
		let peak = 0;
		const result = await mapLimited([1, 2, 3, 4, 5], 2, async (n) => {
			running++;
			peak = Math.max(peak, running);
			await Bun.sleep(1);
			running--;
			return n * 10;
		});
		expect(result).toEqual([10, 20, 30, 40, 50]);
		expect(peak).toBe(2);
	});

	it("answers an empty list", async () => {
		expect(await mapLimited([], 3, async () => 1)).toEqual([]);
	});
});
