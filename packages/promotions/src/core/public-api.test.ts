import { describe, expect, it } from "bun:test";
import {
	createTestPromotions,
	itemInput,
	ORG_A,
	ORG_B,
	publishInput,
} from "../testing/fixtures";

async function setup() {
	const t = createTestPromotions();
	const centro = t.stores.add(ORG_A, { name: "Centro" });
	const bairro = t.stores.add(ORG_A, { name: "Bairro" });
	const vazia = t.stores.add(ORG_A, { name: "Vazia" });
	await t.promotions.publish(ORG_A, publishInput([centro.id, bairro.id]));
	t.clock.advance();
	await t.promotions.publish(
		ORG_A,
		publishInput([centro.id], {
			name: "Padaria",
			items: [
				itemInput({
					sku: "3",
					description: "Pão Francês",
					category: "padaria",
					priceCents: 1299,
					unit: "KG",
				}),
				itemInput({
					sku: "4",
					description: "Alcatra <promo>",
					category: "acougue",
					priceCents: 4999,
					unit: "KG",
				}),
			],
		}),
	);
	await t.promotions.publish(
		ORG_A,
		publishInput([centro.id], {
			name: "Futura",
			startsOn: "2026-09-20",
			endsOn: "2026-09-21",
		}),
	);
	return { ...t, centro, bairro, vazia };
}

describe("OfferCatalog.printableOffers", () => {
	it("merges the active promotions grouped by category, with the receipt", async () => {
		const t = await setup();
		const offers = await t.catalog.printableOffers(
			ORG_A,
			t.centro.id,
			"2026-09-16",
			80,
		);
		expect(offers.promotions).toBe(2);
		expect(offers.items.map((i) => [i.description, i.category])).toEqual([
			["Picanha Bovina Resfriada", "Açougue"],
			["Alcatra <promo>", "Açougue"],
			["Cerveja Heineken Long Neck 330ml", "Bebidas"],
			["Pão Francês", "Padaria"],
		]);
		expect(offers.categories).toEqual([
			{ name: "Açougue", items: 2 },
			{ name: "Bebidas", items: 1 },
			{ name: "Padaria", items: 1 },
		]);
		expect(offers.items[0]).toEqual({
			description: "Picanha Bovina Resfriada",
			category: "Açougue",
			priceCents: 7990,
			unit: "KG",
		});
		expect(offers.receiptHtml).toContain("dia 16/09/2026");
		expect(offers.receiptHtml).toContain("Alcatra &lt;promo&gt;");
		expect(offers.receiptHtml).toContain("size: 80mm auto");
		expect(offers.fingerprint).toMatch(/^[0-9a-f]+$/);
	});

	it("changes the fingerprint when the printable content changes", async () => {
		const t = await setup();
		const before = await t.catalog.printableOffers(
			ORG_A,
			t.centro.id,
			"2026-09-16",
			80,
		);
		const same = await t.catalog.printableOffers(
			ORG_A,
			t.centro.id,
			"2026-09-16",
			80,
		);
		expect(same.fingerprint).toBe(before.fingerprint);
		const narrow = await t.catalog.printableOffers(
			ORG_A,
			t.centro.id,
			"2026-09-16",
			58,
		);
		expect(narrow.fingerprint).not.toBe(before.fingerprint);
		const [first] = [...t.uow.state.promotions.values()];
		if (first?.items[0]) first.items[0].priceCents = 1;
		const after = await t.catalog.printableOffers(
			ORG_A,
			t.centro.id,
			"2026-09-16",
			80,
		);
		expect(after.fingerprint).not.toBe(before.fingerprint);
	});

	it("is empty for a store without offers or another organization", async () => {
		const t = await setup();
		const offers = await t.catalog.printableOffers(
			ORG_B,
			t.centro.id,
			"2026-09-16",
			58,
		);
		expect(offers).toMatchObject({ promotions: 0, items: [], categories: [] });
		expect(offers.receiptHtml).toContain("OFERTAS DE HOJE");
	});
});

describe("OfferCatalog.activeSummary and countByStore", () => {
	it("answers one entry per store, zeros included", async () => {
		const t = await setup();
		expect(
			await t.catalog.activeSummary(
				ORG_A,
				[t.centro.id, t.bairro.id, t.vazia.id],
				"2026-09-16",
			),
		).toEqual([
			{ storeId: t.centro.id, promotions: 2, items: 4 },
			{ storeId: t.bairro.id, promotions: 1, items: 2 },
			{ storeId: t.vazia.id, promotions: 0, items: 0 },
		]);
		expect(await t.catalog.activeSummary(ORG_A, [], "2026-09-16")).toEqual([]);
		expect(
			await t.catalog.activeSummary(ORG_A, [t.centro.id], "2026-09-20"),
		).toEqual([{ storeId: t.centro.id, promotions: 3, items: 6 }]);
	});

	it("counts every promotion of a store (any status)", async () => {
		const t = await setup();
		expect(await t.catalog.countByStore(ORG_A, t.centro.id)).toBe(3);
		expect(await t.catalog.countByStore(ORG_A, t.vazia.id)).toBe(0);
	});
});
