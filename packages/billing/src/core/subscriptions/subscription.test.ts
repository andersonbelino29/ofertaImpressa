import { describe, expect, it } from "bun:test";
import {
	accountView,
	daysLeft,
	effectiveStatus,
	hasAccess,
	type Subscription,
	startTrial,
} from "./subscription";

const START = new Date("2026-11-10T15:00:00.000Z");
const hours = (n: number) => new Date(START.getTime() + n * 3_600_000);
const trial = startTrial("org", START, 3);
const withStatus = (
	status: Subscription["status"],
	overrides: Partial<Subscription> = {},
): Subscription => ({ ...trial, status, ...overrides });

describe("startTrial", () => {
	it("starts a trial of N days from now", () => {
		expect(trial).toEqual({
			organizationId: "org",
			plan: "trial",
			status: "trialing",
			trialEndsAt: new Date("2026-11-13T15:00:00.000Z"),
			createdAt: START,
			updatedAt: START,
		});
	});
});

describe("effective status, access and days left", () => {
	it.each<[string, Subscription, Date, string, boolean, number | null]>([
		["trial just started", trial, START, "trialing", true, 3],
		["trial with 1h left", trial, hours(71), "trialing", true, 1],
		["trial with 25h left", trial, hours(47), "trialing", true, 2],
		["trial ended exactly now", trial, hours(72), "trial_expired", false, null],
		["trial ended long ago", trial, hours(500), "trial_expired", false, null],
		[
			"trialing without an end date",
			withStatus("trialing", { trialEndsAt: null }),
			START,
			"trial_expired",
			false,
			null,
		],
		[
			"active plan",
			withStatus("active", { plan: "monthly", trialEndsAt: null }),
			hours(500),
			"active",
			true,
			null,
		],
		[
			"active after the trial date",
			withStatus("active", { plan: "annual" }),
			hours(500),
			"active",
			true,
			null,
		],
		["suspended", withStatus("suspended"), START, "suspended", false, null],
		["canceled", withStatus("canceled"), START, "canceled", false, null],
	])("%s", (_, sub, now, status, access, left) => {
		expect(effectiveStatus(sub, now)).toBe(status as never);
		expect(hasAccess(sub, now)).toBe(access);
		expect(daysLeft(sub, now)).toBe(left);
	});

	it("account view for the gate", () => {
		expect(accountView(trial, hours(1), 3)).toEqual({
			status: "trialing",
			plan: "trial",
			trialEndsAt: trial.trialEndsAt,
			daysLeft: 3,
			hasAccess: true,
			trialDays: 3,
		});
	});
});
