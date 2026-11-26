import { beforeEach, describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import {
	createTestPromotions,
	ORG_A,
	ORG_B,
	type TestPromotions,
} from "../../testing";
import { MAX_PAGES, missingProductsWarning } from "./erp.service";
import type { ErpPromotion } from "./erp-connection";
import { ERP_MESSAGES } from "./erp-connection.schemas";

let t: TestPromotions;
let storeA: string;
let storeB: string;

beforeEach(() => {
	t = createTestPromotions();
	storeA = t.stores.add(ORG_A, { name: "Loja A" }).id;
	storeB = t.stores.add(ORG_A, { name: "Loja B" }).id;
});

const form = (overrides: Record<string, unknown> = {}) => ({
	baseUrl: "https://erp.example.com/api",
	username: "user",
	password: "secret",
	storeCodes: [
		{ storeId: storeA, code: "1" },
		{ storeId: storeB, code: "4" },
	],
	...overrides,
});

const erpPromotion = (code: string, products: string[]): ErpPromotion => ({
	code,
	name: `PROMO ${code}`,
	startsOn: "2026-09-16",
	endsOn: "2026-09-20",
	storeCodes: ["1", "4"],
	items: products.map((productCode) => ({
		productCode,
		prices: ["1", "4"].map((storeCode) => ({
			storeCode,
			basePrice: 10,
			promoPrice: 8,
			discountPercent: 0,
			packPrice: null,
		})),
	})),
});

const product = (code: string) => ({
	code,
	description: `ARROZ ${code}`,
	unit: "UN",
	department: "MERCEARIA",
	gtin: null,
});

describe("ErpService.getConnection", () => {
	it("answers null while nothing is saved", async () => {
		expect(await t.erp.getConnection(ORG_A)).toBeNull();
	});

	it("answers the saved connection without the password", async () => {
		await t.erp.saveConnection(ORG_A, form());
		const view = await t.erp.getConnection(ORG_A);
		expect(view).toMatchObject({ username: "user", hasPassword: true });
		expect(view).not.toHaveProperty("passwordCipher");
		expect(await t.erp.getConnection(ORG_B)).toBeNull();
	});
});

describe("ErpService.saveConnection", () => {
	it("saves the password encrypted and publishes an event without it", async () => {
		const view = await t.erp.saveConnection(ORG_A, form());
		expect(view).toMatchObject({
			provider: "sysmo",
			partnerKey: "sysmo",
			enabled: true,
			hasPassword: true,
		});
		expect(t.erpConnections.rows.get(ORG_A)?.passwordCipher).toBe(
			"enc(secret)",
		);
		expect(t.events.events).toEqual([
			{
				type: "erp_connection.saved",
				organizationId: ORG_A,
				payload: {
					provider: "sysmo",
					enabled: true,
					stores: 2,
					passwordChanged: true,
				},
			},
		]);
	});

	it("keeps the saved password when the form leaves it empty", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.clock.advance();
		await t.erp.saveConnection(
			ORG_A,
			form({ password: "", username: "other" }),
		);
		const row = t.erpConnections.rows.get(ORG_A);
		expect(row).toMatchObject({
			username: "other",
			passwordCipher: "enc(secret)",
		});
		expect(t.events.events.at(-1)?.payload).toMatchObject({
			passwordChanged: false,
		});
	});

	it("requires a password on the first save", async () => {
		await expect(
			t.erp.saveConnection(ORG_A, form({ password: "" })),
		).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ path: "password", message: ERP_MESSAGES.passwordRequired }],
		});
		expect(t.erpConnections.rows.size).toBe(0);
		expect(t.events.events).toEqual([]);
	});

	it("rejects a store of another organization or inactive", async () => {
		const inactive = t.stores.add(ORG_A, { status: "inactive" }).id;
		const foreign = t.stores.add(ORG_B).id;
		for (const storeId of [inactive, foreign])
			await expect(
				t.erp.saveConnection(
					ORG_A,
					form({
						storeCodes: [
							{ storeId: storeA, code: "1" },
							{ storeId, code: "2" },
						],
					}),
				),
			).rejects.toMatchObject({
				errors: [
					{
						path: "storeCodes.1.storeId",
						message: ERP_MESSAGES.storeUnavailable,
					},
				],
			});
		expect(t.erpConnections.rows.size).toBe(0);
	});

	it("rejects invalid input", async () => {
		await expect(
			t.erp.saveConnection(ORG_A, { baseUrl: "x" }),
		).rejects.toMatchObject({
			code: "invalid_input",
		});
	});
});

describe("ErpService.testConnection", () => {
	it("tries the credentials typed in the form", async () => {
		expect(
			await t.erp.testConnection(ORG_A, form({ partnerKey: "abc" })),
		).toEqual({
			message: ERP_MESSAGES.connected,
		});
		expect(t.erpClient.pings).toEqual([
			{
				baseUrl: "https://erp.example.com/api",
				username: "user",
				password: "secret",
				partnerKey: "abc",
			},
		]);
	});

	it("uses the saved password when the form leaves it empty", async () => {
		await t.erp.saveConnection(ORG_A, form());
		await t.erp.testConnection(ORG_A, form({ password: "" }));
		expect(t.erpClient.pings[0]?.password).toBe("secret");
	});

	it("requires a password when none is saved", async () => {
		await expect(
			t.erp.testConnection(ORG_A, form({ password: "" })),
		).rejects.toMatchObject({
			errors: [{ path: "password" }],
		});
		expect(t.erpClient.pings).toEqual([]);
	});

	it("passes the ERP failure on", async () => {
		t.erpClient.pingError = new DomainError(
			"erp_unauthorized",
			"Usuário ou senha",
			{
				status: 422,
			},
		);
		await expect(t.erp.testConnection(ORG_A, form())).rejects.toMatchObject({
			code: "erp_unauthorized",
		});
	});
});

describe("ErpService.importPromotions", () => {
	const period = { from: "2026-09-16", to: "2026-09-22" };

	it.each([
		[
			"not configured",
			async () => {},
			"erp_not_configured",
			ERP_MESSAGES.notConfigured,
		],
		[
			"disabled",
			async () => t.erp.saveConnection(ORG_A, form({ enabled: false })),
			"erp_disabled",
			ERP_MESSAGES.disabled,
		],
		[
			"without stores",
			async () => t.erp.saveConnection(ORG_A, form({ storeCodes: [] })),
			"erp_no_stores",
			ERP_MESSAGES.noStores,
		],
	])("answers 409 when %s", async (_, arrange, code, message) => {
		await arrange();
		await expect(t.erp.importPromotions(ORG_A, period)).rejects.toMatchObject({
			code,
			status: 409,
			message,
		});
		expect(t.erpClient.pages).toEqual([]);
	});

	it("rejects an invalid or too long period", async () => {
		await expect(
			t.erp.importPromotions(ORG_A, { from: "2026-09-22", to: "2026-09-16" }),
		).rejects.toMatchObject({ code: "invalid_input" });
		await expect(
			t.erp.importPromotions(ORG_A, { from: "2026-09-01", to: "2026-10-02" }),
		).rejects.toMatchObject({
			errors: [{ path: "to", message: ERP_MESSAGES.periodTooLong }],
		});
	});

	it("reads every page, the products, and keeps them for next time", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.pageSize = 1;
		t.erpClient.promotions = [
			erpPromotion("1", ["10", "11"]),
			erpPromotion("2", ["10"]),
		];
		t.erpClient.products = new Map([
			["10", product("10")],
			["11", product("11")],
		]);

		const result = await t.erp.importPromotions(ORG_A, period);

		expect(t.erpClient.credentials?.password).toBe("secret");
		expect(t.erpClient.pages.map((p) => p.page)).toEqual([1, 2]);
		expect(t.erpClient.productCalls).toEqual([
			{ code: "10", storeCode: "1" },
			{ code: "11", storeCode: "1" },
		]);
		expect(result.warning).toBeNull();
		expect(result.products).toEqual({
			total: 2,
			cached: 0,
			read: 2,
			missing: 0,
		});
		expect(
			result.promotions.map((p) => [
				p.externalCode,
				p.storeIds,
				p.items.length,
			]),
		).toEqual([
			["1", [storeA, storeB], 2],
			["2", [storeA, storeB], 1],
		]);
		expect(result.promotions[0]?.items[0]?.originalDescription).toBe(
			"ARROZ 10",
		);

		t.erpClient.productCalls.length = 0;
		const again = await t.erp.importPromotions(ORG_A, period);
		expect(t.erpClient.productCalls).toEqual([]);
		expect(again.products).toEqual({
			total: 2,
			cached: 2,
			read: 0,
			missing: 0,
		});
	});

	it("reads again products older than the cache window", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.promotions = [erpPromotion("1", ["10"])];
		await t.erpProducts.upsertMany(
			ORG_A,
			[product("10")],
			new Date("2026-09-01T00:00:00Z"),
		);
		t.erpClient.products = new Map([["10", product("10")]]);
		const result = await t.erp.importPromotions(ORG_A, period);
		expect(result.products).toMatchObject({ cached: 0, read: 1 });
	});

	it("stops reading products at the first ERP failure and warns", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.promotions = [
			erpPromotion("1", ["10", "11", "12", "13", "14", "15", "16", "17"]),
		];
		t.erpClient.productError = new DomainError(
			"erp_rejected",
			"Sumarização ausente.",
			{
				status: 502,
			},
		);
		const result = await t.erp.importPromotions(ORG_A, period);
		expect(t.erpClient.productCalls.length).toBeLessThan(8);
		expect(result.warning).toBe(
			missingProductsWarning(8, "Sumarização ausente."),
		);
		expect(result.promotions[0]?.items).toHaveLength(8);
		expect(t.erpProducts.upserts).toEqual([]);
	});

	it("warns about products the ERP does not know", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.promotions = [erpPromotion("1", ["10"])];
		const result = await t.erp.importPromotions(ORG_A, period);
		expect(result.warning).toBe(missingProductsWarning(1, null));
	});

	it("rethrows unexpected failures of the product reading", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.promotions = [erpPromotion("1", ["10"])];
		t.erpClient.productError = new Error("boom");
		await expect(t.erp.importPromotions(ORG_A, period)).rejects.toThrow("boom");
	});

	it("answers no promotions without reading products", async () => {
		await t.erp.saveConnection(ORG_A, form());
		const result = await t.erp.importPromotions(ORG_A, period);
		expect(result).toEqual({
			promotions: [],
			warning: null,
			products: { total: 0, cached: 0, read: 0, missing: 0 },
		});
		expect(t.erpClient.productCalls).toEqual([]);
	});

	it(`reads at most ${MAX_PAGES} pages`, async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.pageSize = 1;
		t.erpClient.promotions = Array.from({ length: MAX_PAGES + 3 }, (_, i) =>
			erpPromotion(String(i), []),
		);
		await t.erp.importPromotions(ORG_A, period);
		expect(t.erpClient.pages).toHaveLength(MAX_PAGES);
	});

	it("passes a listing failure on", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.listError = new DomainError("erp_unavailable", "fora", {
			status: 502,
		});
		await expect(t.erp.importPromotions(ORG_A, period)).rejects.toMatchObject({
			code: "erp_unavailable",
		});
	});

	it("reports each page and each product, then the cache", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.pageSize = 1;
		t.erpClient.promotions = [
			erpPromotion("1", ["10", "11"]),
			erpPromotion("2", ["12"]),
		];
		t.erpClient.products = new Map([
			["10", product("10")],
			["11", product("11")],
			["12", product("12")],
		]);
		const events: unknown[] = [];

		await t.erp.importPromotions(ORG_A, period, (event) => events.push(event));

		expect(events).toEqual([
			{ step: "listing", page: 1 },
			{ step: "listed", page: 1, count: 1 },
			{ step: "listing", page: 2 },
			{ step: "listed", page: 2, count: 2 },
			{ step: "products", total: 3, pending: 3, cached: 0 },
			{ step: "product", index: 1, total: 3, code: "10", state: "reading" },
			{ step: "product", index: 2, total: 3, code: "11", state: "reading" },
			{ step: "product", index: 3, total: 3, code: "12", state: "reading" },
			{ step: "product", index: 1, total: 3, code: "10", state: "found" },
			{ step: "product", index: 2, total: 3, code: "11", state: "found" },
			{ step: "product", index: 3, total: 3, code: "12", state: "found" },
		]);

		events.length = 0;
		await t.erp.importPromotions(ORG_A, period, (event) => events.push(event));
		expect(
			events.filter((event) => (event as { step: string }).step === "product"),
		).toEqual([]);
		expect(events).toContainEqual({
			step: "products",
			total: 3,
			pending: 0,
			cached: 3,
		});
	});

	it("reports the first product failure and skips the ones not started", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.promotions = [
			erpPromotion("1", ["1", "2", "3", "4", "5", "6", "7"]),
		];
		t.erpClient.productError = new DomainError("erp_timeout", "demorou", {
			status: 504,
		});
		const events: { step: string; state?: string; message?: string }[] = [];

		await t.erp.importPromotions(ORG_A, period, (event) => events.push(event));

		expect(events.filter((event) => event.step === "stopped")).toEqual([
			{ step: "stopped", message: "demorou" },
		]);
		expect(
			events.filter(
				(event) => event.step === "product" && event.state === "reading",
			),
		).toHaveLength(6);
		expect(t.erpClient.productCalls).toHaveLength(6);
	});
});
