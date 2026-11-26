import { describe, expect, it } from "bun:test";
import { flowValue } from "./store-flow";

describe("flowValue", () => {
	it("is null coupons/updatedAt when the day was never informed", () => {
		expect(flowValue("s1", "2026-11-10", null)).toEqual({
			storeId: "s1",
			day: "2026-11-10",
			coupons: null,
			updatedAt: null,
		});
	});

	it("carries the saved value (zero included)", () => {
		const updatedAt = new Date("2026-11-10T15:00:00Z");
		expect(
			flowValue("s1", "2026-11-10", {
				organizationId: "o",
				storeId: "s1",
				day: "2026-11-10",
				coupons: 0,
				updatedBy: null,
				updatedAt,
			}),
		).toEqual({ storeId: "s1", day: "2026-11-10", coupons: 0, updatedAt });
	});
});
