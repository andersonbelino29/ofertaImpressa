import { describe, expect, it } from "bun:test";
import {
	acceptedJourney,
	at,
	contact,
	journey,
	storeRef,
} from "../../testing/fixtures";
import type { DashboardOrigin } from "./dashboard";
import {
	countBy,
	countedContacts,
	dailyPoints,
	journeysOf,
	ratio,
	variation,
} from "./metrics";

describe("variation", () => {
	it.each([
		["new movement", 5, 0, { kind: "new", percent: null }],
		["nothing before or now", 0, 0, { kind: "none", percent: null }],
		["same value", 5, 5, { kind: "none", percent: null }],
		["growth", 15, 10, { kind: "up", percent: 50 }],
		["drop", 5, 10, { kind: "down", percent: 50 }],
		["drop to zero", 0, 4, { kind: "down", percent: 100 }],
		["more than double", 25, 10, { kind: "up", percent: 150 }],
	])("%s (%d vs %d)", (_, now, before, expected) => {
		expect(variation(now, before)).toEqual(expected as never);
	});
});

describe("ratio", () => {
	it.each([
		[1, 4, 25],
		[0, 0, 0],
		[3, 0, 0],
		[6, 3, 200],
	])("%d ÷ %d = %d%%", (part, total, expected) => {
		expect(ratio(part, total)).toBe(expected);
	});
});

const A = storeRef(1).id;
const B = storeRef(2).id;
const period = { from: "2026-11-04", to: "2026-11-10" };

describe("journeysOf", () => {
	const inside = journey(A, at("2026-11-04", "00:00"));
	const sim = journey(B, at("2026-11-10", "23:59"), { origin: "simulation" });
	const before = journey(A, at("2026-11-03", "23:59"));
	const after = journey(A, at("2026-11-11", "00:00"));
	const all = [inside, sim, before, after];

	it.each([
		["every store and origin", null, "all", [inside, sim]],
		["one store", B, "all", [sim]],
		["station only", null, "station", [inside]],
		["simulation only", null, "simulation", [sim]],
	])("%s", (_, storeId, origin, expected) => {
		expect(
			journeysOf(all, period, {
				storeId: storeId as string | null,
				origin: origin as DashboardOrigin,
			}),
		).toEqual(expected);
	});
});

describe("countedContacts (Novos cadastros)", () => {
	const day = "2026-11-08";
	const c1 = contact(A, at(day), { source: "kiosk" });
	const c2 = contact(A, at(day), { source: "simulation" });
	const c3 = contact(B, at(day), { source: "kiosk" });
	const c4 = contact(B, at(day), { source: "import" });
	const c5 = contact(A, at(day), { source: "manual" });
	const c6 = contact(A, at("2026-11-01"), { source: "kiosk" });
	const j1 = acceptedJourney(c1, { origin: "station" });
	const j2 = acceptedJourney(c2, { origin: "simulation" });
	const j4 = acceptedJourney(c4, { origin: "station" });
	const declined = journey(A, at(day), { choice: "no" });
	const contacts = [c1, c2, c3, c4, c5, c6];
	const journeys = [j1, j2, j4, declined];

	it.each([
		[
			"all: Totem/simulation sources or linked to a yes",
			null,
			"all",
			[c1, c2, c3, c4],
		],
		["station: only linked to station yes journeys", null, "station", [c1, c4]],
		[
			"simulation: only linked to simulation yes journeys",
			null,
			"simulation",
			[c2],
		],
		["one store", B, "all", [c3, c4]],
	])("%s", (_, storeId, origin, expected) => {
		const filters = {
			storeId: storeId as string | null,
			origin: origin as DashboardOrigin,
		};
		expect(
			countedContacts(
				contacts,
				journeysOf(journeys, period, filters),
				period,
				filters,
			),
		).toEqual(expected);
	});

	it("a yes journey without a contact links nothing", () => {
		const filters = { storeId: null, origin: "station" as const };
		const orphan = journey(A, at(day), { choice: "yes" });
		expect(countedContacts([c3], [orphan], period, filters)).toEqual([]);
	});
});

describe("dailyPoints and countBy", () => {
	it("one point per day of the period, zeros included", () => {
		const points = dailyPoints(
			{ from: "2026-11-09", to: "2026-11-10" },
			[journey(A, at("2026-11-10")), journey(A, at("2026-11-10", "23:30"))],
			[contact(A, at("2026-11-09"))],
		);
		expect(points).toEqual([
			{ day: "2026-11-09", impressions: 0, newContacts: 1 },
			{ day: "2026-11-10", impressions: 2, newContacts: 0 },
		]);
	});

	it("counts rows by key", () => {
		expect([...countBy(["a", "b", "a"], (x) => x)]).toEqual([
			["a", 2],
			["b", 1],
		]);
	});
});
