import { describe, expect, it } from "bun:test";
import { resolvePeriod, summarize } from "@offer-hub/analytics";
import { at, journey, kioskRef, storeRef } from "@offer-hub/analytics/testing";
import {
	dashboardOverviewSchema,
	toDashboardResponse,
} from "./dashboard.schemas";

describe("dashboard response", () => {
	it("a real overview (every insight kind) matches the documented schema", () => {
		const store = storeRef(1);
		const overview = summarize(
			{
				stores: [store],
				journeys: [journey(store.id, at("2026-11-08", "10:00"))],
				contacts: [],
				base: { current: 1, previous: 0 },
				flows: [],
				flowsToday: [],
				offers: [{ storeId: store.id, promotions: 0, items: 0 }],
				kiosks: [kioskRef(1, store.id, { status: "inactive" })],
			},
			resolvePeriod({ from: "2026-11-04", to: "2026-11-10" }),
			{ storeId: null, origin: "all" },
			"2026-11-10",
		);
		const response = toDashboardResponse(overview);
		expect(dashboardOverviewSchema.parse(response)).toEqual(response);
		expect(response.insights.map((i) => i.kind)).toEqual([
			"store_without_offers",
			"inactive_kiosk",
			"peak_hour",
			"leader",
		]);
	});
});
