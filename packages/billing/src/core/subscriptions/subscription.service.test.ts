import { describe, expect, it } from "bun:test";
import { createTestBilling, ORG_A, ORG_B } from "../../testing/fixtures";
import { startTrial } from "./subscription";

describe("SubscriptionService.ensure", () => {
	it("starts the trial on first access and publishes it once", async () => {
		const t = createTestBilling(3);
		const first = await t.subscriptions.ensure(ORG_A);
		t.clock.advance(60_000);
		const second = await t.subscriptions.ensure(ORG_A);
		expect(second).toEqual(first);
		expect(first).toMatchObject({
			plan: "trial",
			status: "trialing",
			trialEndsAt: new Date("2026-11-13T15:00:00.000Z"),
		});
		expect(t.events.events).toEqual([
			{
				type: "subscription.trial_started",
				organizationId: ORG_A,
				payload: { plan: "trial", trialEndsAt: "2026-11-13T15:00:00.000Z" },
			},
		]);
	});

	it("uses the configured trial length", async () => {
		const t = createTestBilling(14);
		expect((await t.subscriptions.ensure(ORG_A)).trialEndsAt).toEqual(
			new Date("2026-11-24T15:00:00.000Z"),
		);
	});

	it("does not publish when a concurrent first access already created it", async () => {
		const t = createTestBilling(3);
		const stored = startTrial(ORG_A, new Date("2026-11-01T00:00:00Z"), 3);
		const realFind = t.uow.repos.subscriptions.find;
		// The read misses (another request is inserting), the insert finds the row.
		t.uow.repos.subscriptions.find = async () => null;
		t.uow.put(stored);
		expect(await t.subscriptions.ensure(ORG_A)).toEqual(stored);
		t.uow.repos.subscriptions.find = realFind;
		expect(t.events.events).toEqual([]);
	});
});

describe("SubscriptionService.account and hasAccess", () => {
	it("trialing within the trial", async () => {
		const t = createTestBilling(3);
		expect(await t.subscriptions.account(ORG_A)).toMatchObject({
			status: "trialing",
			daysLeft: 3,
			hasAccess: true,
			trialDays: 3,
		});
		expect(await t.access.hasAccess(ORG_A)).toBe(true);
	});

	it("trial_expired after the trial; other organizations are independent", async () => {
		const t = createTestBilling(3);
		await t.subscriptions.ensure(ORG_A);
		t.clock.advance(3 * 86_400_000);
		expect(await t.subscriptions.account(ORG_A)).toMatchObject({
			status: "trial_expired",
			daysLeft: null,
			hasAccess: false,
		});
		expect(await t.access.hasAccess(ORG_A)).toBe(false);
		expect(await t.access.hasAccess(ORG_B)).toBe(true);
	});

	it("suspended accounts have no access", async () => {
		const t = createTestBilling(3);
		t.uow.put({ ...startTrial(ORG_A, t.clock.now(), 3), status: "suspended" });
		expect(await t.subscriptions.account(ORG_A)).toMatchObject({
			status: "suspended",
			hasAccess: false,
		});
	});
});

describe("SubscriptionService.patch and extendTrial", () => {
	it("lists every subscription", async () => {
		const t = createTestBilling(3);
		await t.subscriptions.ensure(ORG_A);
		await t.subscriptions.ensure(ORG_B);
		const listed = await t.subscriptions.list();
		expect(listed.map((s) => s.organizationId).toSorted()).toEqual(
			[ORG_A, ORG_B].toSorted(),
		);
	});

	it("reactivates an expired trial by extending days from now", async () => {
		const t = createTestBilling(3);
		await t.subscriptions.ensure(ORG_A);
		t.clock.advance(10 * 86_400_000);
		const extended = await t.subscriptions.extendTrial(ORG_A, 30);
		expect(extended).toMatchObject({
			plan: "trial",
			status: "trialing",
			trialEndsAt: new Date("2026-12-20T15:00:00.000Z"),
		});
		expect(await t.access.hasAccess(ORG_A)).toBe(true);
	});

	it("extends from the current end when the trial is still open", async () => {
		const t = createTestBilling(3);
		await t.subscriptions.ensure(ORG_A);
		const extended = await t.subscriptions.extendTrial(ORG_A, 7);
		expect(extended.trialEndsAt).toEqual(new Date("2026-11-20T15:00:00.000Z"));
	});

	it("patches plan and status", async () => {
		const t = createTestBilling(3);
		await t.subscriptions.ensure(ORG_A);
		const patched = await t.subscriptions.patch(ORG_A, {
			plan: "monthly",
			status: "active",
			trialEndsAt: null,
		});
		expect(patched).toMatchObject({
			plan: "monthly",
			status: "active",
			trialEndsAt: null,
		});
		expect(await t.access.hasAccess(ORG_A)).toBe(true);
	});

	it("rejects a nonsense extend length", async () => {
		const t = createTestBilling(3);
		await expect(t.subscriptions.extendTrial(ORG_A, 0)).rejects.toMatchObject({
			code: "invalid_input",
		});
	});
});
