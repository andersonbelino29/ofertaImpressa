import { describe, expect, it } from "bun:test";
import {
	companyInput,
	createTestStoreNetwork,
	ORG_A,
	ORG_B,
	storeInput,
} from "../../testing/fixtures";

describe("CompanyService.create", () => {
	it("normalizes CNPJ, WhatsApp, phone and CEP and announces it", async () => {
		const t = createTestStoreNetwork();
		const company = await t.companies.create(ORG_A, companyInput());
		expect(company).toMatchObject({
			cnpj: "11222333000181",
			whatsapp: "48999991234",
			phone: "4833334444",
			zipCode: "88010000",
			email: "contato@mercadocentral.com.br",
			status: "active",
			storeCount: 0,
		});
		expect(t.events.types()).toEqual(["company.created"]);
	});

	it("requires e-mail and WhatsApp and a valid CNPJ", async () => {
		const t = createTestStoreNetwork();
		await expect(
			t.companies.create(ORG_A, companyInput({ email: "", whatsapp: "" })),
		).rejects.toMatchObject({ code: "invalid_input" });
		await expect(
			t.companies.create(ORG_A, companyInput({ cnpj: "11.222.333/0001-00" })),
		).rejects.toMatchObject({ errors: [{ path: "cnpj" }] });
		await expect(
			t.companies.create(ORG_A, companyInput({ whatsapp: "(00) 1234-5678" })),
		).rejects.toMatchObject({ errors: [{ path: "whatsapp" }] });
		expect(t.events.events).toEqual([]);
	});

	it("refuses a CNPJ already used in the organization, not in another one", async () => {
		const t = createTestStoreNetwork();
		await t.companies.create(ORG_A, companyInput());
		await expect(
			t.companies.create(ORG_A, companyInput()),
		).rejects.toMatchObject({
			code: "conflict",
			errors: [{ path: "cnpj", code: "taken" }],
		});
		await expect(
			t.companies.create(ORG_B, companyInput()),
		).resolves.toBeDefined();
	});
});

describe("CompanyService.update / changeStatus / delete", () => {
	it("updates only what changed, masking contacts in the event", async () => {
		const t = createTestStoreNetwork();
		const company = await t.companies.create(ORG_A, companyInput());
		const same = await t.companies.update(ORG_A, company.id, {
			tradeName: "Mercado Central",
		});
		expect(same).toEqual(company);
		const updated = await t.companies.update(ORG_A, company.id, {
			tradeName: "Mercado Novo",
			whatsapp: "48 98888-0000",
			phone: "",
		});
		expect(updated).toMatchObject({ tradeName: "Mercado Novo", phone: null });
		expect(t.events.events.at(-1)).toMatchObject({
			type: "company.updated",
			payload: {
				changes: {
					tradeName: { from: "Mercado Central", to: "Mercado Novo" },
					whatsapp: { from: "***", to: "***" },
				},
			},
		});
	});

	it("checks the CNPJ when it changes", async () => {
		const t = createTestStoreNetwork();
		await t.companies.create(ORG_A, companyInput());
		const second = await t.companies.create(
			ORG_A,
			companyInput({ cnpj: "45.997.418/0001-53" }),
		);
		await expect(
			t.companies.update(ORG_A, second.id, { cnpj: "11.222.333/0001-81" }),
		).rejects.toMatchObject({ code: "conflict" });
	});

	it("changes status once and ignores a repeated status", async () => {
		const t = createTestStoreNetwork();
		const company = await t.companies.create(ORG_A, companyInput());
		const inactive = await t.companies.changeStatus(ORG_A, company.id, {
			status: "inactive",
		});
		expect(inactive.status).toBe("inactive");
		await t.companies.changeStatus(ORG_A, company.id, { status: "inactive" });
		expect(t.events.types()).toEqual([
			"company.created",
			"company.status_changed",
		]);
		expect(await t.companies.summary(ORG_A)).toEqual({
			active: 0,
			inactive: 1,
			total: 1,
		});
	});

	it("deletes only a company without stores", async () => {
		const t = createTestStoreNetwork();
		const company = await t.companies.create(ORG_A, companyInput());
		await t.stores.create(ORG_A, storeInput(company.id));
		await expect(t.companies.delete(ORG_A, company.id)).rejects.toMatchObject({
			code: "conflict",
			fix: expect.stringContaining("lojas"),
		});
		const empty = await t.companies.create(
			ORG_A,
			companyInput({ cnpj: "45.997.418/0001-53" }),
		);
		await t.companies.delete(ORG_A, empty.id);
		await expect(t.companies.get(ORG_A, empty.id)).rejects.toMatchObject({
			code: "not_found",
		});
		expect(t.events.types()).toContain("company.deleted");
	});

	it("lists with filters (404 for another organization)", async () => {
		const t = createTestStoreNetwork();
		const company = await t.companies.create(ORG_A, companyInput());
		const page = await t.companies.list(
			ORG_A,
			{ search: "central" },
			{ field: "tradeName", direction: "asc" },
			{ limit: 10 },
		);
		expect(page.items.map((c) => c.id)).toEqual([company.id]);
		await expect(t.companies.get(ORG_B, company.id)).rejects.toMatchObject({
			code: "not_found",
		});
	});
});
