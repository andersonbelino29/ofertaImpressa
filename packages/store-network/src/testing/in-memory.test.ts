import { describe, expect, it } from "bun:test";
import { companyInput } from "./fixtures";
import { createInMemoryRepositories, InMemoryUnitOfWork } from "./in-memory";
import { repositoriesContract } from "./repositories.contract";

repositoriesContract("in-memory", async () => createInMemoryRepositories());

describe("InMemoryUnitOfWork", () => {
	it("restores the state when the work fails", async () => {
		const uow = new InMemoryUnitOfWork();
		const input = companyInput();
		await expect(
			uow.run(async (repos) => {
				await repos.companies.insert({
					organizationId: "o",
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
					createdAt: new Date(),
					updatedAt: new Date(),
				});
				throw new Error("boom");
			}),
		).rejects.toThrow("boom");
		expect(uow.state.companies.size).toBe(0);
	});
});
