import { afterAll, describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { companyInput } from "../testing/fixtures";
import { createStoreNetworkInfra } from ".";

const db = await createTestDb();
afterAll(() => db.close());

describe("createUnitOfWork (Postgres)", () => {
	it("rolls back everything written inside a failing run", async () => {
		const { uow, clock } = createStoreNetworkInfra({ db });
		const input = companyInput();
		await expect(
			uow.run(async (repos) => {
				await repos.companies.insert({
					organizationId: "0190a000-0000-7000-8000-0000000000ff",
					legalName: input.legalName,
					tradeName: input.tradeName,
					cnpj: "11222333000181",
					email: input.email,
					whatsapp: "48999991234",
					phone: null,
					zipCode: null,
					street: null,
					number: null,
					complement: null,
					neighborhood: null,
					city: null,
					state: null,
					status: "active",
					createdAt: clock.now(),
					updatedAt: clock.now(),
				});
				throw new Error("boom");
			}),
		).rejects.toThrow("boom");
		const found = await uow.repos.companies.findByCnpj(
			"0190a000-0000-7000-8000-0000000000ff",
			"11222333000181",
		);
		expect(found).toBeNull();
	});
});
