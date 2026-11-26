import { describe, expect, it } from "bun:test";
import { type PromotionStatus, promotionStatus } from "./promotion";

const TODAY = "2026-09-16";

describe("promotionStatus", () => {
	it.each<
		[string, "pending" | "approved", boolean, string, string, PromotionStatus]
	>([
		[
			"within the vigência",
			"approved",
			true,
			"2026-09-10",
			"2026-09-20",
			"active",
		],
		["starts today", "approved", true, "2026-09-16", "2026-09-20", "active"],
		["ends today", "approved", true, "2026-09-10", "2026-09-16", "active"],
		[
			"one-day promotion today",
			"approved",
			true,
			"2026-09-16",
			"2026-09-16",
			"active",
		],
		[
			"starts tomorrow",
			"approved",
			true,
			"2026-09-17",
			"2026-09-20",
			"scheduled",
		],
		[
			"ended yesterday",
			"approved",
			true,
			"2026-09-01",
			"2026-09-15",
			"inactive",
		],
		[
			"disabled within the vigência",
			"approved",
			false,
			"2026-09-10",
			"2026-09-20",
			"inactive",
		],
		[
			"disabled and scheduled",
			"approved",
			false,
			"2026-09-17",
			"2026-09-20",
			"inactive",
		],
		[
			"waiting for approval",
			"pending",
			false,
			"2026-09-10",
			"2026-09-20",
			"pending",
		],
		[
			"pending even when enabled",
			"pending",
			true,
			"2026-09-10",
			"2026-09-20",
			"pending",
		],
	])("%s", (_, approval, enabled, startsOn, endsOn, expected) => {
		expect(
			promotionStatus({ approval, enabled, startsOn, endsOn }, TODAY),
		).toBe(expected);
	});
});
