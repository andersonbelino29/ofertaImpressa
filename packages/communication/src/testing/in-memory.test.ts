import { describe, expect, it } from "bun:test";
import { campaignRepositoryContract } from "./campaign-repository.contract";
import {
	createInMemoryRepositories,
	emptyState,
	InMemoryUnitOfWork,
} from "./in-memory";
import { messageRepositoryContract } from "./message-repository.contract";
import { welcomeRepositoryContract } from "./welcome-repository.contract";
import { whatsappRepositoryContract } from "./whatsapp-repository.contract";

const setup = async () => createInMemoryRepositories(emptyState());
campaignRepositoryContract("in-memory", setup);
messageRepositoryContract("in-memory", setup);
welcomeRepositoryContract("in-memory", setup);
whatsappRepositoryContract("in-memory", setup);

describe("InMemoryUnitOfWork", () => {
	it("restores the state when the work throws", async () => {
		const uow = new InMemoryUnitOfWork();
		const failing = uow.run(async (repos) => {
			await repos.welcome.save({
				organizationId: "o",
				storeId: "s",
				body: "x",
				updatedAt: new Date(),
			});
			throw new Error("boom");
		});
		await expect(failing).rejects.toThrow("boom");
		expect(uow.state.welcome.size).toBe(0);
	});
});
