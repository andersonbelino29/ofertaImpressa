import { describe, expect, it } from "bun:test";
import { kiosksPerformance, storesPerformance } from "@offer-hub/analytics";
import { at, journey, kioskRef, storeRef } from "@offer-hub/analytics/testing";
import {
	engagementTodaySchema,
	kiosksPerformanceSchema,
	storesPerformanceSchema,
	toKiosksPerformanceResponse,
	toStoresPerformanceResponse,
} from "./performance.schemas";

const store = storeRef(1);
const kiosk = kioskRef(1, store.id, { lastSeenAt: at("2026-11-10", "08:00") });
const facts = {
	stores: [store],
	journeys: [journey(store.id, at("2026-11-08"), { kioskId: kiosk.id })],
	contacts: [],
	kiosks: [kiosk, kioskRef(2, store.id)],
};
const period = { from: "2026-11-01", to: "2026-11-10" };
const filters = { storeId: null, origin: "all" as const };

describe("performance responses", () => {
	it("stores performance is plain JSON matching the schema", () => {
		const response = toStoresPerformanceResponse(
			storesPerformance(facts, period, filters),
		);
		expect(storesPerformanceSchema.parse(response)).toEqual(response);
	});

	it("kiosks performance turns dates into ISO strings", () => {
		const response = toKiosksPerformanceResponse(
			kiosksPerformance(facts, period, filters),
		);
		expect(kiosksPerformanceSchema.parse(response)).toEqual(response);
		expect(response.kiosks.map((k) => k.lastSeenAt)).toEqual([
			"2026-11-10T11:00:00.000Z",
			null,
		]);
		expect(response.recent[0]?.requestedAt).toBe("2026-11-08T15:00:00.000Z");
	});

	it("engagement today", () => {
		const value = {
			interactions: 2,
			yes: 1,
			registered: 1,
			conversionRate: 50,
			recurrenceRate: 50,
		};
		expect(engagementTodaySchema.parse(value)).toEqual(value);
	});
});
