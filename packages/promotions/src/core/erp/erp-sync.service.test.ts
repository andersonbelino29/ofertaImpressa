import { beforeEach, describe, expect, it } from "bun:test";
import {
	createTestPromotions,
	ORG_A,
	ORG_B,
	type TestPromotions,
} from "../../testing";
import type { ErpPromotion } from "./erp-connection";
import { defaultSyncPeriod } from "./erp-sync.service";

let t: TestPromotions;
let storeA: string;

beforeEach(() => {
	t = createTestPromotions();
	storeA = t.stores.add(ORG_A, { name: "Loja A" }).id;
});

const form = (overrides: Record<string, unknown> = {}) => ({
	baseUrl: "https://erp.example.com/api",
	username: "user",
	password: "secret",
	storeCodes: [{ storeId: storeA, code: "1" }],
	...overrides,
});

const erpPromotion = (code: string, products: string[]): ErpPromotion => ({
	code,
	name: `PROMO ${code}`,
	startsOn: "2026-09-16",
	endsOn: "2026-09-20",
	storeCodes: ["1"],
	items: products.map((productCode) => ({
		productCode,
		prices: [
			{
				storeCode: "1",
				basePrice: 10,
				promoPrice: 8,
				discountPercent: 0,
				packPrice: null,
			},
		],
	})),
});

const product = (code: string) => ({
	code,
	description: `ARROZ ${code}`,
	unit: "UN",
	department: "MERCEARIA",
	gtin: null,
});

describe("defaultSyncPeriod", () => {
	it("covers today through seven days ahead in Brasília", () => {
		expect(defaultSyncPeriod(new Date("2026-09-16T15:00:00.000Z"))).toEqual({
			from: "2026-09-16",
			to: "2026-09-23",
		});
	});
});

describe("ErpSyncService.syncOrganization", () => {
	it("skips an organization without linked stores", async () => {
		await t.erp.saveConnection(ORG_A, form({ storeCodes: [], enabled: true }));
		await expect(t.sync.syncOrganization(ORG_A)).rejects.toMatchObject({
			code: "erp_no_stores",
		});
	});

	it("saves a new promotion as pending and out of the Totem catalog", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.promotions = [erpPromotion("91", ["10"])];
		t.erpClient.products = new Map([["10", product("10")]]);

		const result = await t.sync.syncOrganization(ORG_A);
		expect(result).toMatchObject({
			organizationId: ORG_A,
			created: 1,
			updated: 0,
			skipped: 0,
		});

		const pending = await t.promotions.list(
			ORG_A,
			{ tab: "pending" },
			{ field: "createdAt", direction: "asc" },
			{ limit: 10 },
		);
		expect(pending.items).toHaveLength(1);
		expect(pending.items[0]).toMatchObject({
			name: "PROMO 91",
			externalCode: "91",
			approval: "pending",
			enabled: false,
			status: "pending",
			source: "erp_api",
		});
		expect(await t.uow.repos.promotions.activeOn(ORG_A, [storeA], "2026-09-16")).toEqual(
			[],
		);
		expect(t.erpConnections.rows.get(ORG_A)?.syncRequestedAt).toBeNull();
	});

	it("updates a pending offer and leaves an approved one alone", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.promotions = [erpPromotion("91", ["10"])];
		t.erpClient.products = new Map([["10", product("10")]]);
		await t.sync.syncOrganization(ORG_A);

		t.erpClient.promotions = [
			{
				...erpPromotion("91", ["10"]),
				name: "PROMO 91 ATUALIZADA",
				endsOn: "2026-09-25",
			},
		];
		const second = await t.sync.syncOrganization(ORG_A);
		expect(second).toMatchObject({ created: 0, updated: 1, skipped: 0 });

		const [pending] = (
			await t.promotions.list(
				ORG_A,
				{ tab: "pending" },
				{ field: "createdAt", direction: "asc" },
				{ limit: 10 },
			)
		).items;
		expect(pending).toMatchObject({
			name: "PROMO 91 ATUALIZADA",
			endsOn: "2026-09-25",
			approval: "pending",
		});

		await t.promotions.approve(ORG_A, pending?.id as string);
		t.erpClient.promotions = [
			{ ...erpPromotion("91", ["10"]), name: "IGNORAR" },
		];
		const third = await t.sync.syncOrganization(ORG_A);
		expect(third).toMatchObject({ created: 0, updated: 0, skipped: 1 });
		const again = await t.promotions.get(ORG_A, pending?.id as string);
		expect(again).toMatchObject({
			name: "PROMO 91 ATUALIZADA",
			approval: "approved",
			enabled: true,
			status: "active",
		});
		expect(
			await t.uow.repos.promotions.activeOn(ORG_A, [storeA], "2026-09-16"),
		).toHaveLength(1);
	});
});

describe("ErpSyncService.listReady", () => {
	it("lists enabled connections with stores", async () => {
		await t.erp.saveConnection(ORG_A, form());
		await t.erp.saveConnection(
			ORG_B,
			form({ storeCodes: [], enabled: true }),
		);
		const ready = await t.sync.listReady();
		expect(ready.map((row) => row.organizationId)).toEqual([ORG_A]);
		expect(ready[0]?.syncRequestedAt).toBeInstanceOf(Date);
	});
});

describe("ErpSyncService.syncReady", () => {
	it("runs ready organizations in parallel and can limit to sync requests", async () => {
		const storeB = t.stores.add(ORG_B, { name: "Loja B" }).id;
		await t.erp.saveConnection(ORG_A, form());
		await t.erp.saveConnection(
			ORG_B,
			form({
				storeCodes: [{ storeId: storeB, code: "2" }],
			}),
		);
		const price = (storeCode: string) => ({
			storeCode,
			basePrice: 10,
			promoPrice: 8,
			discountPercent: 0,
			packPrice: null,
		});
		t.erpClient.promotions = [
			{
				code: "1",
				name: "PROMO 1",
				startsOn: "2026-09-16",
				endsOn: "2026-09-20",
				storeCodes: ["1", "2"],
				items: [
					{
						productCode: "10",
						prices: [price("1"), price("2")],
					},
				],
			},
		];
		t.erpClient.products = new Map([["10", product("10")]]);

		const all = await t.sync.syncReady();
		expect(all.map((r) => r.organizationId).sort()).toEqual(
			[ORG_A, ORG_B].sort(),
		);
		expect(all.every((r) => r.created === 1)).toBe(true);

		expect(await t.sync.syncReady({ onlyRequested: true })).toEqual([]);

		const row = t.erpConnections.rows.get(ORG_A);
		if (row)
			t.erpConnections.rows.set(ORG_A, {
				...row,
				syncRequestedAt: new Date("2026-09-16T16:00:00.000Z"),
			});
		t.erpClient.promotions = [
			{
				code: "2",
				name: "PROMO 2",
				startsOn: "2026-09-16",
				endsOn: "2026-09-20",
				storeCodes: ["1"],
				items: [{ productCode: "10", prices: [price("1")] }],
			},
		];
		const requested = await t.sync.syncReady({ onlyRequested: true });
		expect(requested).toHaveLength(1);
		expect(requested[0]?.organizationId).toBe(ORG_A);
		expect(requested[0]?.created).toBe(1);
	});
});
