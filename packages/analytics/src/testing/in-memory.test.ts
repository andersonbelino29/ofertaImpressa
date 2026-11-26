import { describe, expect, it } from "bun:test";
import { createInMemoryFlowRepository, InMemoryUnitOfWork } from "./in-memory";
import { storeFlowRepositoryContract } from "./store-flow-repository.contract";

storeFlowRepositoryContract("in-memory", async () => ({
	flows: createInMemoryFlowRepository(),
}));

describe("InMemoryUnitOfWork", () => {
	it("discards the writes of a failed run", async () => {
		const uow = new InMemoryUnitOfWork();
		const failing = uow.run(async (repos) => {
			await repos.flows.upsert({
				organizationId: "org",
				storeId: "s",
				day: "2026-11-10",
				coupons: 1,
				updatedBy: null,
				updatedAt: new Date(),
			});
			throw new Error("boom");
		});
		await expect(failing).rejects.toThrow("boom");
		expect(await uow.repos.flows.find("org", "s", "2026-11-10")).toBeNull();
	});
});
