import { beforeEach, describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import {
	at,
	createTestAnalytics,
	journey,
	kioskRef,
	ORG_A,
	ORG_B,
	storeRef,
	type TestAnalytics,
	TODAY,
} from "../../testing/fixtures";

let t: TestAnalytics;
const ALFA = storeRef(1, { name: "Alfa" });
const OLD = storeRef(2, { name: "Antiga", status: "inactive" });

beforeEach(() => {
	t = createTestAnalytics();
	t.stores.add(ORG_A, ALFA);
	t.stores.add(ORG_A, OLD);
	t.kiosks.addKiosk(ORG_A, kioskRef(1, ALFA.id));
	t.kiosks.addJourney(
		ORG_A,
		journey(ALFA.id, at("2026-10-12"), { kioskId: kioskRef(1, ALFA.id).id }),
	);
	t.kiosks.addJourney(
		ORG_A,
		journey(OLD.id, at(TODAY, "09:00"), { choice: "yes" }),
	);
	t.kiosks.addJourney(ORG_A, journey(ALFA.id, at("2026-10-01")));
});

describe("PerformanceService", () => {
	it("stores: defaults to the last 30 days and names stores known only from prints", async () => {
		const result = await t.performance.stores(ORG_A, {});
		expect(result.period).toEqual({ from: "2026-10-12", to: TODAY });
		expect(result.stores.map((s) => [s.name, s.impressions])).toEqual([
			["Alfa", 1],
			["Antiga", 1],
		]);
	});

	it("kiosks: per kiosk with the explicit filters", async () => {
		const result = await t.performance.kiosks(ORG_A, {
			from: "2026-10-01",
			to: "2026-10-31",
			storeId: ALFA.id,
			origin: "station",
		});
		expect(result.totals).toMatchObject({ kiosks: 1, impressions: 2 });
		expect(result.unattributedImpressions).toBe(1);
	});

	it("engagement today counts Brasília today's journeys", async () => {
		expect(await t.performance.engagementToday(ORG_A, {})).toEqual({
			interactions: 1,
			yes: 1,
			registered: 0,
			conversionRate: 100,
			recurrenceRate: 0,
		});
		expect(
			(await t.performance.engagementToday(ORG_A, { storeId: ALFA.id }))
				.interactions,
		).toBe(0);
	});

	it("rejects bad filters and other organizations' stores", async () => {
		const invalid = await t.performance
			.stores(ORG_A, { origin: "x" })
			.catch((e) => e);
		expect(invalid).toBeInstanceOf(DomainError);
		expect(invalid.code).toBe("invalid_input");
		const missing = await t.performance
			.engagementToday(ORG_B, { storeId: ALFA.id })
			.catch((e) => e);
		expect(missing.code).toBe("not_found");
		const badId = await t.performance
			.engagementToday(ORG_A, { storeId: "x" })
			.catch((e) => e);
		expect(badId.code).toBe("invalid_input");
	});
});
