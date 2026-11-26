import { describe, expect, it } from "bun:test";
import {
	acceptedJourney,
	at,
	contact,
	journey,
	kioskRef,
	storeRef,
	TODAY,
} from "../../testing/fixtures";
import type { PerformanceFacts, PerformanceFilters } from "./performance";
import {
	engagementToday,
	kiosksPerformance,
	storesPerformance,
} from "./performance";

const PERIOD = { from: "2026-11-01", to: "2026-11-10" };
const ALFA = storeRef(1, { name: "Alfa", city: "Campinas", state: "SP" });
const BETA = storeRef(2, { name: "Beta", logoUrl: "/files/beta.png" });
const OLD = storeRef(3, { name: "Antiga", status: "inactive" });
const ALL: PerformanceFilters = { storeId: null, origin: "all" };
const K1 = kioskRef(1, ALFA.id, {
	name: "Entrada",
	code: "ABCDEF0123",
	lastSeenAt: at(TODAY, "11:00"),
});
const K2 = kioskRef(2, ALFA.id, { name: "Caixa", status: "inactive" });
const K3 = kioskRef(3, BETA.id, { name: "Hall", status: "pending_activation" });

const c1 = contact(ALFA.id, at("2026-11-05"));
const c2 = contact(BETA.id, at("2026-11-06"), { source: "simulation" });
const journeys = [
	acceptedJourney(c1, { kioskId: K1.id }),
	journey(ALFA.id, at("2026-11-05", "10:00"), { kioskId: K1.id, choice: "no" }),
	journey(ALFA.id, at("2026-11-07", "10:00"), { kioskId: K2.id }),
	acceptedJourney(c2, { origin: "simulation" }),
	journey(OLD.id, at("2026-11-08", "18:00"), { origin: "simulation" }),
	journey(ALFA.id, at("2026-10-20")),
];

function facts(overrides: Partial<PerformanceFacts> = {}): PerformanceFacts {
	return {
		stores: [ALFA, BETA, OLD],
		journeys,
		contacts: [c1, c2],
		kiosks: [K1, K2, K3],
		...overrides,
	};
}

describe("storesPerformance", () => {
	it("one row per store with conversion, kiosks and share", () => {
		const result = storesPerformance(facts(), PERIOD, ALL);
		expect(result.totals).toEqual({
			stores: 2,
			impressions: 5,
			newContacts: 2,
			conversionRate: 40,
		});
		expect(result.stores).toEqual([
			{
				storeId: ALFA.id,
				name: "Alfa",
				status: "active",
				logoUrl: null,
				primaryColor: "#078738",
				city: "Campinas",
				state: "SP",
				impressions: 3,
				newContacts: 1,
				conversionRate: (1 / 3) * 100,
				activeKiosks: 1,
				totalKiosks: 2,
				share: 60,
			},
			expect.objectContaining({
				name: "Beta",
				impressions: 1,
				newContacts: 1,
				conversionRate: 100,
				activeKiosks: 0,
				totalKiosks: 1,
				share: 20,
				logoUrl: "/files/beta.png",
			}),
			expect.objectContaining({
				name: "Antiga",
				status: "inactive",
				impressions: 1,
				newContacts: 0,
				share: 20,
			}),
		]);
		expect(result.daily).toHaveLength(10);
		expect(result.daily[4]).toEqual({
			day: "2026-11-05",
			impressions: 2,
			newContacts: 1,
		});
	});

	it("filters the origin and the store", () => {
		const station = storesPerformance(facts(), PERIOD, {
			storeId: null,
			origin: "station",
		});
		expect(station.totals).toMatchObject({ impressions: 3, newContacts: 1 });
		const beta = storesPerformance(facts(), PERIOD, {
			storeId: BETA.id,
			origin: "all",
		});
		expect(beta.totals).toMatchObject({
			stores: 1,
			impressions: 1,
			newContacts: 1,
		});
		expect(beta.stores.map((s) => s.name)).toEqual(["Beta"]);
	});

	it("'—' (null) conversion and share without impressions; unknown stores keep a name", () => {
		const empty = storesPerformance(
			facts({ journeys: [], contacts: [] }),
			PERIOD,
			ALL,
		);
		expect(empty.totals.conversionRate).toBeNull();
		expect(
			empty.stores.map((s) => [s.name, s.conversionRate, s.share]),
		).toEqual([
			["Alfa", null, null],
			["Beta", null, null],
		]);
		const ghost = "0190c000-0000-7000-8000-000000000999";
		const removed = storesPerformance(
			facts({ journeys: [journey(ghost, at("2026-11-02"))], contacts: [] }),
			PERIOD,
			ALL,
		);
		expect(removed.stores[0]).toMatchObject({
			name: "Loja removida",
			status: "inactive",
			primaryColor: "#078738",
			city: null,
		});
	});
});

describe("kiosksPerformance", () => {
	it("one row per kiosk, unattributed prints and recent activity", () => {
		const result = kiosksPerformance(facts(), PERIOD, ALL);
		expect(result.totals).toEqual({
			kiosks: 3,
			active: 1,
			inactive: 2,
			impressions: 5,
			newContacts: 2,
			conversionRate: 40,
		});
		expect(
			result.kiosks.map((k) => [
				k.name,
				k.storeName,
				k.impressions,
				k.newContacts,
			]),
		).toEqual([
			["Entrada", "Alfa", 2, 1],
			["Caixa", "Alfa", 1, 0],
			["Hall", "Beta", 0, 0],
		]);
		expect(result.kiosks[0]).toMatchObject({
			code: "ABCDEF0123",
			status: "active",
			lastSeenAt: K1.lastSeenAt,
		});
		expect(result.unattributedImpressions).toBe(2);
		expect(
			result.recent.map((r) => [r.storeName, r.kioskName, r.origin]),
		).toEqual([
			["Antiga", null, "simulation"],
			["Alfa", "Caixa", "station"],
			["Beta", null, "simulation"],
			["Alfa", "Entrada", "station"],
			["Alfa", "Entrada", "station"],
		]);
	});

	it("a store filter limits kiosks; a print of a kiosk not listed is unattributed", () => {
		const result = kiosksPerformance(facts(), PERIOD, {
			storeId: BETA.id,
			origin: "all",
		});
		expect(result.kiosks.map((k) => k.name)).toEqual(["Hall"]);
		expect(result.totals).toMatchObject({
			kiosks: 1,
			active: 0,
			impressions: 1,
		});
		const other = kiosksPerformance(
			facts({
				journeys: [journey(ALFA.id, at("2026-11-02"), { kioskId: "gone" })],
			}),
			PERIOD,
			ALL,
		);
		expect(other.unattributedImpressions).toBe(1);
		expect(other.recent[0]?.kioskName).toBeNull();
		expect(other.totals.conversionRate).toBe(200);
	});

	it("conversion is null without impressions", () => {
		const result = kiosksPerformance(facts({ journeys: [] }), PERIOD, ALL);
		expect(result.totals.conversionRate).toBeNull();
		expect(result.recent).toEqual([]);
	});
});

describe("engagementToday", () => {
	const today = [
		journey(ALFA.id, at(TODAY, "08:00"), { choice: "yes" }),
		journey(ALFA.id, at(TODAY, "09:00"), { choice: "registered" }),
		journey(BETA.id, at(TODAY, "10:00"), {
			choice: "no",
			origin: "simulation",
		}),
		journey(BETA.id, at(TODAY, "11:00")),
		journey(ALFA.id, at("2026-11-09", "23:59"), { choice: "yes" }),
	];

	it.each<[string, string | null, Record<string, number>]>([
		[
			"every store",
			null,
			{
				interactions: 4,
				yes: 1,
				registered: 1,
				conversionRate: 25,
				recurrenceRate: 25,
			},
		],
		[
			"one store",
			ALFA.id,
			{
				interactions: 2,
				yes: 1,
				registered: 1,
				conversionRate: 50,
				recurrenceRate: 50,
			},
		],
		[
			"no interactions",
			"none",
			{
				interactions: 0,
				yes: 0,
				registered: 0,
				conversionRate: 0,
				recurrenceRate: 0,
			},
		],
	])("%s", (_, storeId, expected) => {
		expect(engagementToday(today, TODAY, storeId)).toEqual(expected as never);
	});
});
