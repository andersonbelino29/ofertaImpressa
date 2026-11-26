import { describe, expect, it } from "bun:test";
import {
	storeFlowSchema,
	storeFlowValueSchema,
	toStoreFlowResponse,
	toStoreFlowValueResponse,
} from "./store-flows.schemas";

const STORE = "0190c000-0000-7000-8000-000000000001";
const at = new Date("2026-11-10T15:00:00.000Z");

describe("store flow responses", () => {
	it("maps a never-informed day", () => {
		const value = toStoreFlowValueResponse({
			storeId: STORE,
			day: "2026-11-10",
			coupons: null,
			updatedAt: null,
		});
		expect(storeFlowValueSchema.parse(value)).toEqual({
			storeId: STORE,
			day: "2026-11-10",
			coupons: null,
			updatedAt: null,
		});
	});

	it("maps dates to ISO strings", () => {
		expect(
			toStoreFlowValueResponse({
				storeId: STORE,
				day: "2026-11-10",
				coupons: 3,
				updatedAt: at,
			}).updatedAt,
		).toBe("2026-11-10T15:00:00.000Z");
		const flow = toStoreFlowResponse({
			organizationId: "org",
			storeId: STORE,
			day: "2026-11-10",
			coupons: 7,
			updatedBy: null,
			updatedAt: at,
		});
		expect(storeFlowSchema.parse(flow)).toEqual({
			storeId: STORE,
			day: "2026-11-10",
			coupons: 7,
			updatedAt: "2026-11-10T15:00:00.000Z",
		});
	});
});
