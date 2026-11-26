import { beforeEach, describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import {
	acceptedJourney,
	at,
	contact,
	createTestAnalytics,
	id,
	journey,
	kioskRef,
	ORG_A,
	ORG_B,
	storeRef,
	type TestAnalytics,
	TODAY,
} from "../../testing/fixtures";
import { PERIOD_ERROR } from "../period";

let t: TestAnalytics;
const ALFA = storeRef(1, { name: "Alfa" });
const BETA = storeRef(2, { name: "Beta" });
const OLD = storeRef(3, { name: "Antiga", status: "inactive" });

async function rejection(promise: Promise<unknown>) {
	const error = await promise.then(
		() => null,
		(e: unknown) => e,
	);
	expect(error).toBeInstanceOf(DomainError);
	return error as DomainError;
}

beforeEach(() => {
	t = createTestAnalytics();
	for (const store of [ALFA, BETA, OLD]) t.stores.add(ORG_A, store);
	t.stores.add(ORG_B, storeRef(9, { name: "Outra" }));
});

describe("DashboardService.overview", () => {
	it("defaults to the last 7 days and reads every port", async () => {
		const c = contact(ALFA.id, at("2026-11-09"));
		t.contacts.add(ORG_A, c);
		t.contacts.add(
			ORG_A,
			contact(BETA.id, at("2026-11-01"), { source: "import" }),
		);
		t.kiosks.addJourney(ORG_A, acceptedJourney(c));
		t.kiosks.addJourney(ORG_A, journey(BETA.id, at("2026-11-02")));
		t.kiosks.addJourney(ORG_A, journey(OLD.id, at("2026-11-08")));
		t.kiosks.addJourney(ORG_B, journey(id(1), at("2026-11-08")));
		t.kiosks.addKiosk(ORG_A, kioskRef(1, ALFA.id));
		t.offers.set(ORG_A, TODAY, { storeId: ALFA.id, promotions: 2, items: 9 });
		await t.storeFlows.save(ORG_A, {
			storeId: ALFA.id,
			day: TODAY,
			coupons: 40,
		});
		await t.storeFlows.save(ORG_A, {
			storeId: BETA.id,
			day: TODAY,
			coupons: 60,
		});

		const overview = await t.dashboard.overview(ORG_A, {});
		expect(overview.period).toMatchObject({
			from: "2026-11-04",
			to: TODAY,
			days: 7,
		});
		expect(overview.filters).toEqual({ storeId: null, origin: "all" });
		expect(overview.kpis.impressions).toMatchObject({ value: 2, previous: 1 });
		expect(overview.kpis.newContacts).toMatchObject({ value: 1, rate: 50 });
		expect(overview.kpis.contactsBase).toMatchObject({ value: 2, previous: 1 });
		expect(overview.kpis.activeOffers).toMatchObject({
			promotions: 2,
			items: 9,
		});
		expect(overview.kpis.monitoredStores.value).toBe(2);
		expect(overview.kpis.kiosks).toMatchObject({ active: 1, total: 1 });
		expect(overview.flowToday).toEqual({ coupons: 100 });
		expect(overview.ranking.map((r) => [r.name, r.impressions])).toEqual([
			["Alfa", 1],
			["Antiga", 1],
			["Beta", 0],
		]);
		expect(overview.insights[0]).toEqual({
			kind: "store_without_offers",
			storeId: BETA.id,
			name: "Beta",
		});
	});

	it("filters one store and origin, with an explicit period", async () => {
		t.kiosks.addJourney(ORG_A, journey(ALFA.id, at("2026-10-05")));
		t.kiosks.addJourney(
			ORG_A,
			journey(ALFA.id, at("2026-10-05"), { origin: "simulation" }),
		);
		t.kiosks.addJourney(ORG_A, journey(BETA.id, at("2026-10-05")));
		const overview = await t.dashboard.overview(ORG_A, {
			from: "2026-10-01",
			to: "2026-10-31",
			storeId: ALFA.id,
			origin: "station",
		});
		expect(overview.period).toMatchObject({
			days: 31,
			previousFrom: "2026-08-31",
		});
		expect(overview.kpis.impressions.value).toBe(1);
		expect(overview.ranking.map((r) => r.name)).toEqual(["Alfa"]);
	});

	it("an organization without stores gets zeros", async () => {
		const overview = await t.dashboard.overview(id(5, "0190a000"), {});
		expect(overview.kpis.monitoredStores.value).toBe(0);
		expect(overview.kpis.impressions.flowNote).toBe("incomplete");
		expect(overview.ranking).toEqual([]);
	});

	it("rejects a period over 366 days", async () => {
		const error = await rejection(
			t.dashboard.overview(ORG_A, { from: "2025-01-01", to: "2026-11-10" }),
		);
		expect(error).toMatchObject({
			code: "invalid_input",
			message: PERIOD_ERROR,
		});
	});

	it("rejects an unknown origin and a malformed date", async () => {
		expect(
			(await rejection(t.dashboard.overview(ORG_A, { origin: "legacy" }))).code,
		).toBe("invalid_input");
		const error = await rejection(
			t.dashboard.overview(ORG_A, { from: "2026-02-31" }),
		);
		expect(error.errors?.[0]).toMatchObject({
			path: "from",
			message: PERIOD_ERROR,
		});
	});

	it("404 for a store of another organization", async () => {
		const error = await rejection(
			t.dashboard.overview(ORG_B, { storeId: ALFA.id }),
		);
		expect(error.code).toBe("not_found");
	});
});
