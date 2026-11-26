import { describe, expect, it } from "bun:test";
import {
	companyInput,
	createTestStoreNetwork,
	ORG_A,
	ORG_B,
	storeInput,
} from "../../testing/fixtures";

async function withCompany() {
	const t = createTestStoreNetwork();
	const company = await t.companies.create(ORG_A, companyInput());
	return { t, company };
}

describe("StoreService.create", () => {
	it("creates with defaults (colors, hours, slug) and the company name", async () => {
		const { t, company } = await withCompany();
		const store = await t.stores.create(ORG_A, storeInput(company.id));
		expect(store).toMatchObject({
			slug: "mercado-central-centro",
			companyName: "Mercado Central",
			cnpj: "45997418000153",
			whatsapp: "48988887777",
			primaryColor: "#078738",
			secondaryColor: "#0bb34b",
			status: "active",
			timezone: "America/Sao_Paulo",
		});
		expect(store.openingHours).toHaveLength(7);
		expect(t.events.types()).toContain("store.created");
	});

	it("picks a free slug and accepts colors, logo and hours", async () => {
		const { t, company } = await withCompany();
		await t.stores.create(ORG_A, storeInput(company.id, { cnpj: null }));
		const second = await t.stores.create(
			ORG_A,
			storeInput(company.id, {
				cnpj: "",
				primaryColor: "#FF0000",
				logoUrl: "http://localhost:3000/v1/files/logos/x.png",
				openingHours: [{ weekday: 0, open: true, from: "07:00", to: "22:00" }],
			}),
		);
		expect(second.slug).toBe("mercado-central-centro-2");
		expect(second.cnpj).toBeNull();
		expect(second.primaryColor).toBe("#ff0000");
		expect(second.openingHours[0]).toMatchObject({
			from: "07:00",
			to: "22:00",
		});
		expect(second.openingHours[1]?.open).toBe(false);
	});

	it("requires an active company of the organization", async () => {
		const { t, company } = await withCompany();
		await t.companies.changeStatus(ORG_A, company.id, { status: "inactive" });
		await expect(
			t.stores.create(ORG_A, storeInput(company.id)),
		).rejects.toMatchObject({
			errors: [{ path: "companyId", code: "inactive" }],
		});
		await expect(
			t.stores.create(ORG_B, storeInput(company.id)),
		).rejects.toMatchObject({
			errors: [{ path: "companyId", code: "not_found" }],
		});
	});

	it("refuses invalid hours and a duplicated CNPJ", async () => {
		const { t, company } = await withCompany();
		await expect(
			t.stores.create(
				ORG_A,
				storeInput(company.id, {
					openingHours: [
						{ weekday: 3, open: true, from: "18:00", to: "08:00" },
					],
				}),
			),
		).rejects.toMatchObject({ errors: [{ path: "openingHours.3" }] });
		await t.stores.create(ORG_A, storeInput(company.id));
		await expect(
			t.stores.create(ORG_A, storeInput(company.id, { name: "Outra" })),
		).rejects.toMatchObject({ code: "conflict", errors: [{ path: "cnpj" }] });
		await expect(
			t.stores.create(ORG_A, storeInput(company.id, { name: "" })),
		).rejects.toMatchObject({ code: "invalid_input" });
	});
});

describe("StoreService.update / openingHours / status / delete", () => {
	it("updates fields, renews the slug and masks contacts in the event", async () => {
		const { t, company } = await withCompany();
		const store = await t.stores.create(ORG_A, storeInput(company.id));
		expect(
			await t.stores.update(ORG_A, store.id, { city: "Florianópolis" }),
		).toEqual(store);
		const updated = await t.stores.update(ORG_A, store.id, {
			name: "Mercado Central Trindade",
			whatsapp: "(48) 97777-6666",
			cnpj: null,
		});
		expect(updated).toMatchObject({
			slug: "mercado-central-trindade",
			cnpj: null,
			whatsapp: "48977776666",
		});
		expect(t.events.events.at(-1)).toMatchObject({
			type: "store.updated",
			payload: { changes: { whatsapp: { from: "***", to: "***" } } },
		});
	});

	it("checks company and CNPJ when they change", async () => {
		const { t, company } = await withCompany();
		const a = await t.stores.create(ORG_A, storeInput(company.id));
		const b = await t.stores.create(
			ORG_A,
			storeInput(company.id, { name: "B", cnpj: null }),
		);
		await expect(
			t.stores.update(ORG_A, b.id, { cnpj: a.cnpj }),
		).rejects.toMatchObject({ code: "conflict" });
		await expect(
			t.stores.update(ORG_A, b.id, {
				companyId: "0190a000-0000-7000-8000-000000000999",
			}),
		).rejects.toMatchObject({ errors: [{ path: "companyId" }] });
	});

	it("replaces the opening hours", async () => {
		const { t, company } = await withCompany();
		const store = await t.stores.create(ORG_A, storeInput(company.id));
		const updated = await t.stores.setOpeningHours(ORG_A, store.id, {
			openingHours: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
				weekday,
				open: weekday < 6,
				from: "09:00",
				to: "19:00",
			})),
		});
		expect(updated.openingHours[6]?.open).toBe(false);
		await expect(
			t.stores.setOpeningHours(ORG_A, store.id, {
				openingHours: [{ weekday: 0, open: true, from: "10:00", to: "10:00" }],
			}),
		).rejects.toMatchObject({ code: "invalid_input" });
	});

	it("inactivates and reactivates (needs an active company)", async () => {
		const { t, company } = await withCompany();
		const store = await t.stores.create(ORG_A, storeInput(company.id));
		await t.stores.changeStatus(ORG_A, store.id, { status: "inactive" });
		expect(
			await t.stores.changeStatus(ORG_A, store.id, { status: "inactive" }),
		).toMatchObject({
			status: "inactive",
		});
		await t.companies.changeStatus(ORG_A, company.id, { status: "inactive" });
		await expect(
			t.stores.changeStatus(ORG_A, store.id, { status: "active" }),
		).rejects.toMatchObject({ errors: [{ path: "companyId" }] });
		expect(await t.stores.summary(ORG_A)).toEqual({
			active: 0,
			inactive: 1,
			total: 1,
		});
	});

	it("deletes only a store without references", async () => {
		const { t, company } = await withCompany();
		const store = await t.stores.create(ORG_A, storeInput(company.id));
		t.references.set(store.id, 2);
		await expect(t.stores.delete(ORG_A, store.id)).rejects.toMatchObject({
			code: "conflict",
			fix: "Inative a loja: ela mantém o histórico.",
		});
		t.references.set(store.id, 0);
		await t.stores.delete(ORG_A, store.id);
		await expect(t.stores.get(ORG_A, store.id)).rejects.toMatchObject({
			code: "not_found",
		});
		expect(t.events.types()).toContain("store.deleted");
	});

	it("lists and exports every page", async () => {
		const { t, company } = await withCompany();
		for (const name of ["A", "B", "C"])
			await t.stores.create(
				ORG_A,
				storeInput(company.id, { name, cnpj: null }),
			);
		const page = await t.stores.list(
			ORG_A,
			{},
			{ field: "name", direction: "asc" },
			{ limit: 2 },
		);
		expect(page.items).toHaveLength(2);
		const rows = [];
		for await (const row of t.stores.exportRows(
			ORG_A,
			{},
			{ field: "name", direction: "asc" },
		))
			rows.push(row.name);
		expect(rows).toEqual(["A", "B", "C"]);
	});
});
