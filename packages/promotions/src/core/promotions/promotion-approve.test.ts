import { beforeEach, describe, expect, it } from "bun:test";
import {
	createTestPromotions,
	ORG_A,
	type TestPromotions,
} from "../../testing";
import type { ErpPromotion } from "../erp/erp-connection";

let t: TestPromotions;
let storeA: string;
let storeB: string;

beforeEach(() => {
	t = createTestPromotions();
	storeA = t.stores.add(ORG_A, { name: "Centro" }).id;
	storeB = t.stores.add(ORG_A, { name: "Bairro" }).id;
});

const form = () => ({
	baseUrl: "https://erp.example.com/api",
	username: "user",
	password: "secret",
	storeCodes: [
		{ storeId: storeA, code: "1" },
		{ storeId: storeB, code: "4" },
	],
});

const erpPromotion = (): ErpPromotion => ({
	code: "91",
	name: "PROMO FIM DE SEMANA",
	startsOn: "2026-09-16",
	endsOn: "2026-09-20",
	storeCodes: ["1", "4"],
	items: [
		{
			productCode: "10",
			prices: ["1", "4"].map((storeCode) => ({
				storeCode,
				basePrice: 10,
				promoPrice: 8,
				discountPercent: 0,
				packPrice: null,
			})),
		},
	],
});

describe("PromotionService.approve", () => {
	it("approves every copy of the group and publishes the event", async () => {
		await t.erp.saveConnection(ORG_A, form());
		t.erpClient.promotions = [erpPromotion()];
		t.erpClient.products = new Map([
			[
				"10",
				{
					code: "10",
					description: "ARROZ",
					unit: "UN",
					department: "MERCEARIA",
					gtin: null,
				},
			],
		]);
		await t.sync.syncOrganization(ORG_A);
		const [pending] = (
			await t.promotions.list(
				ORG_A,
				{ tab: "pending" },
				{ field: "createdAt", direction: "asc" },
				{ limit: 10 },
			)
		).items;
		expect(pending).toBeDefined();

		const result = await t.promotions.approve(ORG_A, pending?.id as string);
		expect(result.promotions).toHaveLength(2);
		expect(result.promotions.every((p) => p.approval === "approved")).toBe(
			true,
		);
		expect(result.promotions.every((p) => p.enabled)).toBe(true);
		expect(result.promotions.every((p) => p.status === "active")).toBe(true);
		expect(t.events.events.at(-1)).toMatchObject({
			type: "promotion.approved",
			organizationId: ORG_A,
			payload: {
				groupId: pending?.groupId,
				promotionIds: result.promotions.map((p) => p.id),
			},
		});
		expect(
			await t.uow.repos.promotions.activeOn(
				ORG_A,
				[storeA, storeB],
				"2026-09-16",
			),
		).toHaveLength(2);
	});

	it("rejects an already approved promotion", async () => {
		const published = await t.promotions.publish(ORG_A, {
			storeIds: [storeA],
			name: "Manual",
			startsOn: "2026-09-16",
			endsOn: "2026-09-20",
			source: "manual",
			items: [
				{
					description: "Item",
					category: "mercearia",
					priceCents: 100,
				},
			],
		});
		await expect(
			t.promotions.approve(ORG_A, published.promotions[0]?.id as string),
		).rejects.toMatchObject({ code: "conflict", status: 409 });
	});
});
