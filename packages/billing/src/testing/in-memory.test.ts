import { describe, expect, it } from "bun:test";
import { startTrial } from "../core/subscriptions/subscription";
import {
	createInMemorySubscriptionRepository,
	InMemoryUnitOfWork,
} from "./in-memory";
import { subscriptionRepositoryContract } from "./subscription-repository.contract";

subscriptionRepositoryContract("in-memory", async () => ({
	subscriptions: createInMemorySubscriptionRepository(),
}));

describe("InMemoryUnitOfWork", () => {
	it("discards the writes of a failed run", async () => {
		const uow = new InMemoryUnitOfWork();
		const failing = uow.run(async (repos) => {
			await repos.subscriptions.insertIfAbsent(
				startTrial("org", new Date(), 3),
			);
			throw new Error("boom");
		});
		await expect(failing).rejects.toThrow("boom");
		expect(await uow.repos.subscriptions.find("org")).toBeNull();
	});
});
