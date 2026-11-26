import { describe, expect, it } from "vitest";
import { campaign } from "../testing";
import { campaignAbilities } from "./labels";
import { namesById, shareOf } from "./names";
import { campaignTimeline } from "./timeline";

describe("campaignAbilities", () => {
	it.each([
		[
			"draft",
			{ edit: true, send: true, schedule: true, cancel: false, delete: true },
		],
		[
			"scheduled",
			{ edit: true, send: true, schedule: true, cancel: true, delete: false },
		],
		[
			"sent",
			{
				edit: false,
				send: false,
				schedule: false,
				cancel: false,
				delete: false,
			},
		],
		[
			"canceled",
			{
				edit: false,
				send: false,
				schedule: false,
				cancel: false,
				delete: true,
			},
		],
	] as const)("%s", (status, expected) => {
		expect(campaignAbilities(status)).toEqual(expected);
	});
});

describe("campaignTimeline", () => {
	const keys = (overrides: Parameters<typeof campaign>[0]) =>
		campaignTimeline(campaign(overrides)).map((s) => `${s.key}:${s.state}`);

	it("follows each status", () => {
		expect(keys({})).toEqual([
			"created:done",
			"waiting:current",
			"pending:pending",
		]);
		expect(
			keys({ status: "scheduled", scheduledAt: "2026-11-11T12:00:00.000Z" }),
		).toEqual(["created:done", "scheduled:current", "pending:pending"]);
		expect(
			keys({
				status: "sent",
				scheduledAt: "2026-11-11T12:00:00.000Z",
				sentAt: "2026-11-11T12:00:00.000Z",
			}),
		).toEqual(["created:done", "scheduled:done", "sent:done"]);
		expect(
			keys({ status: "sent", sentAt: "2026-11-11T12:00:00.000Z" }),
		).toEqual(["created:done", "sent:done"]);
		expect(
			keys({ status: "canceled", scheduledAt: "2026-11-11T12:00:00.000Z" }),
		).toEqual(["created:done", "scheduled:done", "canceled:stopped"]);
	});
});

describe("names", () => {
	it("maps ids to names and computes shares", () => {
		expect(namesById([{ id: "a", name: "A" }]).get("a")).toBe("A");
		expect(namesById(undefined).size).toBe(0);
		expect(shareOf(1, 4)).toBe(25);
		expect(shareOf(1, 0)).toBe(0);
	});
});
