import { beforeAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import type { AnalyticsRepositories } from "../core/ports";
import type { StoreDailyFlow } from "../core/store-flow/store-flow";

const AT = new Date("2026-11-10T15:00:00.000Z");

export function storeFlowRepositoryContract(
	name: string,
	setup: () => Promise<AnalyticsRepositories>,
) {
	describe(`StoreFlowRepository contract (${name})`, () => {
		let repos: AnalyticsRepositories;
		beforeAll(async () => {
			repos = await setup();
		});

		const flow = (
			organizationId: string,
			storeId: string,
			day: string,
			coupons: number,
		): StoreDailyFlow => ({
			organizationId,
			storeId,
			day,
			coupons,
			updatedBy: null,
			updatedAt: AT,
		});

		it("returns null for a day never informed", async () => {
			expect(
				await repos.flows.find(randomUUIDv7(), randomUUIDv7(), "2026-11-10"),
			).toBeNull();
		});

		it("inserts, then replaces (never sums) the value of the same store/day", async () => {
			const org = randomUUIDv7();
			const store = randomUUIDv7();
			const user = randomUUIDv7();
			await repos.flows.upsert(flow(org, store, "2026-11-10", 120));
			const later = new Date(AT.getTime() + 60_000);
			const saved = await repos.flows.upsert({
				...flow(org, store, "2026-11-10", 80),
				updatedBy: user,
				updatedAt: later,
			});
			expect(saved).toEqual({
				organizationId: org,
				storeId: store,
				day: "2026-11-10",
				coupons: 80,
				updatedBy: user,
				updatedAt: later,
			});
			expect((await repos.flows.find(org, store, "2026-11-10"))?.coupons).toBe(
				80,
			);
		});

		it("keeps stores and days independent and isolates organizations", async () => {
			const org = randomUUIDv7();
			const other = randomUUIDv7();
			const [s1, s2] = [randomUUIDv7(), randomUUIDv7()];
			await repos.flows.upsert(flow(org, s1, "2026-11-08", 10));
			await repos.flows.upsert(flow(org, s1, "2026-11-09", 0));
			await repos.flows.upsert(flow(org, s2, "2026-11-09", 30));
			await repos.flows.upsert(flow(org, s2, "2026-11-11", 40));
			await repos.flows.upsert(flow(other, s1, "2026-11-09", 99));

			const range = await repos.flows.listRange(org, {
				from: "2026-11-08",
				to: "2026-11-10",
			});
			expect(range.map((r) => [r.day, r.coupons])).toEqual([
				["2026-11-08", 10],
				["2026-11-09", s1 < s2 ? 0 : 30],
				["2026-11-09", s1 < s2 ? 30 : 0],
			]);
			const one = await repos.flows.listRange(org, {
				storeIds: [s2],
				from: "2026-11-01",
				to: "2026-11-30",
			});
			expect(one.map((r) => r.coupons)).toEqual([30, 40]);
			expect(
				await repos.flows.listRange(org, {
					storeIds: [],
					from: "2026-11-01",
					to: "2026-11-30",
				}),
			).toEqual([]);
			expect(await repos.flows.find(other, s2, "2026-11-09")).toBeNull();
		});
	});
}
