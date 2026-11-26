import { describe, expect, it } from "bun:test";
import {
	companyInput,
	createTestStoreNetwork,
	ORG_A,
	ORG_B,
	storeInput,
} from "../testing/fixtures";

describe("StoreDirectory", () => {
	it("finds stores and lists the active ones by name", async () => {
		const t = createTestStoreNetwork();
		const company = await t.companies.create(ORG_A, companyInput());
		const b = await t.stores.create(
			ORG_A,
			storeInput(company.id, { name: "B", cnpj: null }),
		);
		const a = await t.stores.create(
			ORG_A,
			storeInput(company.id, { name: "A", cnpj: null }),
		);
		const c = await t.stores.create(
			ORG_A,
			storeInput(company.id, { name: "C", cnpj: null }),
		);
		await t.stores.changeStatus(ORG_A, c.id, { status: "inactive" });

		expect(await t.directory.findStore(ORG_A, a.id)).toEqual({
			id: a.id,
			companyId: company.id,
			name: "A",
			legalName: "Mercado Central Ltda",
			slug: "a",
			status: "active",
			primaryColor: "#078738",
			secondaryColor: "#0bb34b",
			logoUrl: null,
			timezone: "America/Sao_Paulo",
			city: "Florianópolis",
			state: "SC",
		});
		expect(await t.directory.findStore(ORG_B, a.id)).toBeNull();
		expect(
			(await t.directory.findStores(ORG_A, [c.id, b.id]))
				.map((s) => s.name)
				.sort(),
		).toEqual(["B", "C"]);
		expect(await t.directory.findStores(ORG_A, [])).toEqual([]);
		expect((await t.directory.listActive(ORG_A)).map((s) => s.name)).toEqual([
			"A",
			"B",
		]);
	});
});
