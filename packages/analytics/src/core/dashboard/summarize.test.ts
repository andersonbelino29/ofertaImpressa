import { describe, expect, it } from "bun:test";
import { datesBetween } from "@offer-hub/kernel";
import {
	acceptedJourney,
	at,
	contact,
	journey,
	kioskRef,
	storeRef,
	TODAY,
} from "../../testing/fixtures";
import { resolvePeriod } from "../period";
import type { JourneyFact, StoreRef } from "../ports";
import type {
	DashboardFacts,
	DashboardFilters,
	DashboardOverview,
	FlowFact,
} from "./dashboard";
import { dashboardCsvFilename, dashboardCsvRows } from "./dashboard";
import { HEATMAP_STORES, MAX_INSIGHTS, summarize } from "./summarize";

const PERIOD = resolvePeriod({ from: "2026-11-04", to: "2026-11-10" });
const DAYS = datesBetween(PERIOD.from, PERIOD.to);
const STORE_A = storeRef(1, { name: "Alfa" });
const STORE_B = storeRef(2, { name: "Beta" });
const STORE_C = storeRef(3, { name: "Gama", status: "inactive" });
const A = STORE_A.id;
const B = STORE_B.id;
const ALL: DashboardFilters = { storeId: null, origin: "all" };

function facts(overrides: Partial<DashboardFacts> = {}): DashboardFacts {
	return {
		stores: [STORE_A, STORE_B, STORE_C],
		journeys: [],
		contacts: [],
		base: { current: 0, previous: 0 },
		flows: [],
		flowsToday: [],
		offers: [
			{ storeId: A, promotions: 2, items: 30 },
			{ storeId: B, promotions: 1, items: 5 },
		],
		kiosks: [],
		...overrides,
	};
}

const run = (f: Partial<DashboardFacts> = {}, filters = ALL) =>
	summarize(facts(f), PERIOD, filters, TODAY);

const many = (n: number, make: (i: number) => JourneyFact) =>
	Array.from({ length: n }, (_, i) => make(i));

const flowsFor = (stores: string[], coupons: number, days = DAYS): FlowFact[] =>
	stores.flatMap((storeId) => days.map((day) => ({ storeId, day, coupons })));

describe("summarize › Impressões do Totem and the print/flow rate", () => {
	const seven = many(7, (i) => journey(A, at(DAYS[i] as string)));
	const twentyEight = many(28, (i) => journey(B, at(DAYS[i % 7] as string)));

	it.each<
		[
			string,
			Partial<DashboardFacts>,
			{ value: number; flowRate: number | null; flowNote: string | null },
		]
	>([
		[
			"no prints, no flow",
			{},
			{ value: 0, flowRate: null, flowNote: "incomplete" },
		],
		[
			"complete flow: impressions ÷ coupons",
			{ journeys: seven, flows: flowsFor([A, B], 10) },
			{ value: 7, flowRate: 5, flowNote: null },
		],
		[
			"rate above 100% is not capped",
			{ journeys: twentyEight, flows: flowsFor([A, B], 1) },
			{ value: 28, flowRate: 200, flowNote: null },
		],
		[
			"flow informed as zero",
			{ journeys: seven, flows: flowsFor([A, B], 0) },
			{ value: 7, flowRate: null, flowNote: "zero" },
		],
		[
			"one store/day missing → incomplete",
			{ journeys: seven, flows: flowsFor([A, B], 10).slice(1) },
			{ value: 7, flowRate: null, flowNote: "incomplete" },
		],
		[
			"inactive stores and days outside the period do not complete it",
			{
				journeys: seven,
				flows: [
					...flowsFor([A], 10),
					...flowsFor([STORE_C.id], 10),
					{ storeId: B, day: "2026-11-03", coupons: 10 },
				],
			},
			{ value: 7, flowRate: null, flowNote: "incomplete" },
		],
		[
			"no monitored store → incomplete",
			{ stores: [STORE_C], journeys: seven },
			{ value: 7, flowRate: null, flowNote: "incomplete" },
		],
	])("%s", (_, input, expected) => {
		expect(run(input).kpis.impressions).toMatchObject(expected);
	});

	it("only the selected store's flow is required when filtering a store", () => {
		const result = run(
			{ journeys: seven, flows: flowsFor([A], 7) },
			{ storeId: A, origin: "all" },
		);
		expect(result.kpis.impressions).toMatchObject({
			value: 7,
			flowRate: (7 / 49) * 100,
			flowNote: null,
		});
	});

	it("compares with the previous period of the same length", () => {
		const previous = many(4, () => journey(A, at("2026-10-30")));
		expect(
			run({ journeys: [...seven, ...previous] }).kpis.impressions,
		).toMatchObject({
			value: 7,
			previous: 4,
			variation: { kind: "up", percent: 75 },
		});
	});
});

describe("summarize › variations vs the previous period", () => {
	it.each<
		[
			string,
			number,
			number,
			DashboardOverview["kpis"]["impressions"]["variation"],
		]
	>([
		["Novo movimento", 3, 0, { kind: "new", percent: null }],
		["Sem variação (nothing)", 0, 0, { kind: "none", percent: null }],
		["Sem variação (same)", 2, 2, { kind: "none", percent: null }],
		["drop", 1, 4, { kind: "down", percent: 75 }],
	])("%s", (_, now, before, expected) => {
		const journeys = [
			...many(now, () => journey(A, at("2026-11-05"))),
			...many(before, () => journey(A, at("2026-11-01"))),
		];
		expect(run({ journeys }).kpis.impressions.variation).toEqual(expected);
	});

	it("state KPIs are always 'Estado atual'", () => {
		const { kpis } = run();
		for (const kpi of [kpis.activeOffers, kpis.monitoredStores, kpis.kiosks])
			expect(kpi.variation).toEqual({ kind: "current", percent: null });
	});
});

describe("summarize › answers, new contacts and origins", () => {
	const day = "2026-11-08";
	const c1 = contact(A, at(day), { source: "kiosk" });
	const c2 = contact(A, at(day), { source: "simulation" });
	const c3 = contact(B, at(day), { source: "kiosk" });
	const c4 = contact(B, at(day), { source: "import" });
	const c5 = contact(A, at(day), { source: "manual" });
	const previousContact = contact(A, at("2026-11-02"), { source: "kiosk" });
	const journeys = [
		acceptedJourney(c1, { origin: "station" }),
		acceptedJourney(c2, { origin: "simulation" }),
		acceptedJourney(c4, { origin: "station" }),
		journey(A, at(day), { choice: "no" }),
		journey(A, at(day), { choice: "no", origin: "simulation" }),
		journey(B, at(day), { choice: "registered" }),
		journey(B, at(day)),
		journey(A, at("2026-11-02"), { choice: "no" }),
	];
	const input = {
		journeys,
		contacts: [c1, c2, c3, c4, c5, previousContact],
	};

	it.each<[string, DashboardFilters["origin"], Record<string, unknown>]>([
		[
			"all origins",
			"all",
			{
				impressions: 7,
				newContacts: { value: 4, previous: 1, rate: (4 / 7) * 100 },
				declined: { value: 2, previous: 1, rate: (2 / 7) * 100 },
				registered: { value: 1, previous: 0, rate: (1 / 7) * 100 },
			},
		],
		[
			"Totens físicos",
			"station",
			{
				impressions: 5,
				newContacts: { value: 2, previous: 0, rate: 40 },
				declined: { value: 1, previous: 1, rate: 20 },
				registered: { value: 1, previous: 0, rate: 20 },
			},
		],
		[
			"Simulações",
			"simulation",
			{
				impressions: 2,
				newContacts: { value: 1, previous: 0, rate: 50 },
				declined: { value: 1, previous: 0, rate: 50 },
				registered: { value: 0, previous: 0, rate: 0 },
			},
		],
	])("%s", (_, origin, expected) => {
		const { kpis } = run(input, { storeId: null, origin });
		expect(kpis.impressions.value).toBe(expected.impressions as number);
		expect(kpis.newContacts).toMatchObject(expected.newContacts as object);
		expect(kpis.declined).toMatchObject(expected.declined as object);
		expect(kpis.registered).toMatchObject(expected.registered as object);
	});

	it("rates are 0 without impressions", () => {
		const { kpis } = run({ contacts: [c1] });
		expect(kpis.newContacts).toMatchObject({ value: 1, rate: 0 });
	});

	it("funnel and behavior donut", () => {
		const result = run(input);
		expect(result.funnel).toEqual({
			impressions: 7,
			answered: 6,
			accepted: 3,
			newContacts: 4,
			registered: 1,
		});
		expect(result.behavior).toEqual({
			accepted: 3,
			registered: 1,
			declined: 2,
			unanswered: 1,
			answered: 6,
			recurrenceRate: (1 / 6) * 100,
		});
	});

	it("recurrence is 0 without answers", () => {
		expect(
			run({ journeys: [journey(A, at(day))] }).behavior.recurrenceRate,
		).toBe(0);
	});
});

describe("summarize › snapshots (offers, stores, kiosks, base, flow today)", () => {
	const kiosks = [
		kioskRef(1, A),
		kioskRef(2, A, { status: "inactive", name: "Caixa 2" }),
		kioskRef(3, B, { status: "pending_activation" }),
		kioskRef(4, B),
	];

	it.each<[string, string | null, Record<string, unknown>]>([
		[
			"every store",
			null,
			{
				activeOffers: { promotions: 3, items: 35 },
				monitoredStores: { value: 2 },
				kiosks: { active: 2, total: 4 },
				alerts: { storesWithoutOffers: 0, inactiveKiosks: 2 },
			},
		],
		[
			"store A",
			A,
			{
				activeOffers: { promotions: 2, items: 30 },
				monitoredStores: { value: 1 },
				kiosks: { active: 1, total: 2 },
				alerts: { storesWithoutOffers: 0, inactiveKiosks: 1 },
			},
		],
		[
			"an inactive store is not monitored",
			STORE_C.id,
			{
				activeOffers: { promotions: 0, items: 0 },
				monitoredStores: { value: 0 },
				kiosks: { active: 0, total: 0 },
				alerts: { storesWithoutOffers: 0, inactiveKiosks: 0 },
			},
		],
	])("%s", (_, storeId, expected) => {
		const result = run({ kiosks }, { storeId, origin: "all" });
		expect(result.kpis.activeOffers).toMatchObject(
			expected.activeOffers as object,
		);
		expect(result.kpis.monitoredStores).toMatchObject(
			expected.monitoredStores as object,
		);
		expect(result.kpis.kiosks).toMatchObject(expected.kiosks as object);
		expect(result.alerts).toEqual(
			expected.alerts as DashboardOverview["alerts"],
		);
	});

	it("contacts base compares the end of each period", () => {
		expect(
			run({ base: { current: 12, previous: 8 } }).kpis.contactsBase,
		).toEqual({
			value: 12,
			previous: 8,
			variation: { kind: "up", percent: 50 },
		});
	});

	it("flow today sums today's values of the selection only", () => {
		const flowsToday = [
			{ storeId: A, day: TODAY, coupons: 100 },
			{ storeId: B, day: TODAY, coupons: 50 },
			{ storeId: B, day: "2026-11-09", coupons: 999 },
		];
		expect(run({ flowsToday }).flowToday).toEqual({ coupons: 150 });
		expect(
			run({ flowsToday }, { storeId: B, origin: "all" }).flowToday,
		).toEqual({
			coupons: 50,
		});
	});
});

describe("summarize › daily, hours and heatmap (Brasília)", () => {
	// 2026-11-10T01:30Z is 22:30 of Monday 2026-11-09 in Brasília
	const lateMonday = journey(A, new Date("2026-11-10T01:30:00Z"));
	const tuesdayMorning = journey(A, at("2026-11-10", "09:15"));
	const tuesdayB = journey(B, at("2026-11-10", "09:45"));

	it("buckets days and hours by Brasília time", () => {
		const result = run({ journeys: [lateMonday, tuesdayMorning, tuesdayB] });
		expect(result.daily.map((d) => [d.day, d.impressions])).toEqual(
			DAYS.map((day) => [
				day,
				day === "2026-11-09" ? 1 : day === "2026-11-10" ? 2 : 0,
			]),
		);
		expect(result.hours).toHaveLength(24);
		expect(result.hours[22]).toEqual({ hour: 22, impressions: 1 });
		expect(result.hours[9]).toEqual({ hour: 9, impressions: 2 });
	});

	it("weekday heatmap: Monday = 0, rows follow the ranking", () => {
		const result = run({ journeys: [lateMonday, tuesdayMorning, tuesdayB] });
		expect(result.heatmap).toEqual({
			rows: [
				{ storeId: A, name: "Alfa", weekdays: [1, 1, 0, 0, 0, 0, 0] },
				{ storeId: B, name: "Beta", weekdays: [0, 1, 0, 0, 0, 0, 0] },
			],
			max: 1,
		});
	});

	it(`keeps the top ${HEATMAP_STORES} stores`, () => {
		const stores: StoreRef[] = Array.from({ length: 8 }, (_, i) =>
			storeRef(10 + i, { name: `Loja ${String.fromCharCode(65 + i)}` }),
		);
		const journeys = stores.flatMap((s, i) =>
			many(i + 1, () => journey(s.id, at("2026-11-06"))),
		);
		const { heatmap } = run({ stores, journeys, offers: [] });
		expect(heatmap.rows.map((r) => r.name)).toEqual([
			"Loja H",
			"Loja G",
			"Loja F",
			"Loja E",
			"Loja D",
			"Loja C",
		]);
		expect(heatmap.max).toBe(8);
	});

	it("empty heatmap max is 0", () => {
		expect(run({ stores: [] }).heatmap).toEqual({ rows: [], max: 0 });
	});
});

describe("summarize › ranking", () => {
	const unknown = "0190c000-0000-7000-8000-000000000999";
	const c = contact(B, at("2026-11-06"));

	it("sorts by impressions, then contacts, then name; keeps stores with prints", () => {
		const journeys = [
			journey(B, at("2026-11-06")),
			journey(A, at("2026-11-06")),
			acceptedJourney(c),
			journey(STORE_C.id, at("2026-11-06")),
			journey(STORE_C.id, at("2026-11-06")),
			journey(unknown, at("2026-11-06")),
		];
		const { ranking } = run({ journeys, contacts: [c] });
		expect(ranking).toEqual([
			{
				storeId: B,
				name: "Beta",
				impressions: 2,
				newContacts: 1,
				activeOffers: 1,
			},
			{
				storeId: STORE_C.id,
				name: "Gama",
				impressions: 2,
				newContacts: 0,
				activeOffers: 0,
			},
			{
				storeId: A,
				name: "Alfa",
				impressions: 1,
				newContacts: 0,
				activeOffers: 2,
			},
			{
				storeId: unknown,
				name: "Loja removida",
				impressions: 1,
				newContacts: 0,
				activeOffers: 0,
			},
		]);
	});

	it("ties without movement are by name; inactive stores without prints are left out", () => {
		expect(run().ranking.map((r) => r.name)).toEqual(["Alfa", "Beta"]);
	});

	it("CSV rows and filename", () => {
		const overview = run({ journeys: [journey(A, at("2026-11-06"))] });
		expect(dashboardCsvRows(overview)).toEqual([
			["Alfa", 1, 0, 2],
			["Beta", 0, 0, 1],
		]);
		expect(dashboardCsvFilename(overview.period)).toBe(
			"OfertaHub_2026-11-04_2026-11-10.csv",
		);
	});
});

describe("summarize › insights", () => {
	const noOffers = [{ storeId: B, promotions: 0, items: 0 }];

	it("store without offers, inactive kiosk, peak hour and leader, in order", () => {
		const kiosk = kioskRef(1, A, { status: "inactive", name: "Caixa 1" });
		const journeys = [
			journey(A, at("2026-11-06", "10:00")),
			journey(A, at("2026-11-06", "10:30")),
			journey(A, at("2026-11-06", "18:00")),
		];
		expect(
			run({ offers: noOffers, kiosks: [kiosk], journeys }).insights,
		).toEqual([
			{ kind: "store_without_offers", storeId: A, name: "Alfa" },
			{ kind: "store_without_offers", storeId: B, name: "Beta" },
			{
				kind: "inactive_kiosk",
				kioskId: kiosk.id,
				name: "Caixa 1",
				storeId: A,
			},
			{ kind: "peak_hour", hour: 10, impressions: 2 },
		]);
	});

	it(`never more than ${MAX_INSIGHTS}`, () => {
		const kiosks = many(
			6,
			() => kioskRef(0, A, { status: "inactive" }) as never,
		);
		expect(run({ kiosks: kiosks as never }).insights).toHaveLength(
			MAX_INSIGHTS,
		);
	});

	it("peak hour keeps the first hour on ties; leader needs impressions", () => {
		const journeys = [
			journey(B, at("2026-11-06", "08:10")),
			journey(A, at("2026-11-06", "15:00")),
		];
		expect(run({ journeys }).insights).toEqual([
			{ kind: "peak_hour", hour: 8, impressions: 1 },
			{
				kind: "leader",
				storeId: A,
				name: "Alfa",
				impressions: 1,
				newContacts: 0,
			},
		]);
	});

	it("nothing to recommend without movement and with offers", () => {
		expect(run().insights).toEqual([]);
	});
});

describe("summarize › period echo", () => {
	it("returns the period, previous period, filters and today", () => {
		const result = run({}, { storeId: A, origin: "station" });
		expect(result.period).toEqual({
			from: "2026-11-04",
			to: "2026-11-10",
			days: 7,
			previousFrom: "2026-10-28",
			previousTo: "2026-11-03",
		});
		expect(result.filters).toEqual({ storeId: A, origin: "station" });
		expect(result.today).toBe(TODAY);
	});
});
