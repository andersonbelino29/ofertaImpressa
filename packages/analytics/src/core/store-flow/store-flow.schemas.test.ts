import { describe, expect, it } from "bun:test";
import { MAX_COUPONS, STORE_FLOW_ERROR } from "./store-flow";
import { storeFlowInputSchema } from "./store-flow.schemas";

const STORE = "0190c000-0000-7000-8000-000000000001";

describe("storeFlowInputSchema", () => {
	it.each([0, 1420, MAX_COUPONS])("accepts %d coupons", (coupons) => {
		expect(
			storeFlowInputSchema.parse({
				storeId: STORE,
				day: "2026-11-10",
				coupons,
			}),
		).toEqual({ storeId: STORE, day: "2026-11-10", coupons });
	});

	it.each([
		["negative", { storeId: STORE, day: "2026-11-10", coupons: -1 }, "coupons"],
		[
			"fraction",
			{ storeId: STORE, day: "2026-11-10", coupons: 1.5 },
			"coupons",
		],
		[
			"too big",
			{ storeId: STORE, day: "2026-11-10", coupons: MAX_COUPONS + 1 },
			"coupons",
		],
		["text", { storeId: STORE, day: "2026-11-10", coupons: "10" }, "coupons"],
		["no store", { day: "2026-11-10", coupons: 1 }, "storeId"],
		["bad store", { storeId: "x", day: "2026-11-10", coupons: 1 }, "storeId"],
		["bad date", { storeId: STORE, day: "2026-13-01", coupons: 1 }, "day"],
		["no date", { storeId: STORE, coupons: 1 }, "day"],
	])("rejects %s with the screen message", (_, input, path) => {
		const result = storeFlowInputSchema.safeParse(input);
		expect(result.success).toBe(false);
		expect(result.error?.issues[0]).toMatchObject({
			path: [path],
			message: STORE_FLOW_ERROR,
		});
	});
});
