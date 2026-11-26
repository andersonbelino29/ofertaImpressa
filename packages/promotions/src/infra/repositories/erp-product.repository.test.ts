import { afterAll, describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { createErpProductRepository } from "./erp-product.repository";

const db = await createTestDb();
afterAll(() => db.close());

const ORG = "0190a000-0000-7000-8000-00000000000a";

describe("createErpProductRepository", () => {
	it("reads and writes more products than one statement takes", async () => {
		const repo = createErpProductRepository(db);
		const products = Array.from({ length: 1201 }, (_, i) => ({
			code: String(i),
			description: `PRODUTO ${i}`,
			unit: "UN",
			department: null,
			gtin: null,
		}));
		const now = new Date("2026-11-17T12:00:00.000Z");
		await repo.upsertMany(ORG, products, now);
		const found = await repo.findFresh(
			ORG,
			products.map((p) => p.code),
			now,
		);
		expect(found).toHaveLength(1201);
	});

	it("answers nothing for no codes", async () => {
		expect(
			await createErpProductRepository(db).findFresh(ORG, [], new Date(0)),
		).toEqual([]);
	});
});
