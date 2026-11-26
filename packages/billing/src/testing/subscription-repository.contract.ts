import { beforeAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import type { BillingRepositories } from "../core/ports";
import { startTrial } from "../core/subscriptions/subscription";

const NOW = new Date("2026-11-10T15:00:00.000Z");

export function subscriptionRepositoryContract(
	name: string,
	setup: () => Promise<BillingRepositories>,
) {
	describe(`SubscriptionRepository contract (${name})`, () => {
		let repos: BillingRepositories;
		beforeAll(async () => {
			repos = await setup();
		});

		it("finds nothing before the first access", async () => {
			expect(await repos.subscriptions.find(randomUUIDv7())).toBeNull();
		});

		it("inserts once; a second insert keeps the stored row", async () => {
			const org = randomUUIDv7();
			const first = await repos.subscriptions.insertIfAbsent(
				startTrial(org, NOW, 3),
			);
			expect(first).toEqual({
				created: true,
				subscription: {
					organizationId: org,
					plan: "trial",
					status: "trialing",
					trialEndsAt: new Date("2026-11-13T15:00:00.000Z"),
					createdAt: NOW,
					updatedAt: NOW,
				},
			});
			const again = await repos.subscriptions.insertIfAbsent(
				startTrial(org, new Date("2026-12-01T00:00:00Z"), 30),
			);
			expect(again).toEqual({
				created: false,
				subscription: first.subscription,
			});
			expect(await repos.subscriptions.find(org)).toEqual(first.subscription);
		});

		it("isolates organizations", async () => {
			const org = randomUUIDv7();
			await repos.subscriptions.insertIfAbsent(startTrial(org, NOW, 3));
			expect(await repos.subscriptions.find(randomUUIDv7())).toBeNull();
		});
	});
}
