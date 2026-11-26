import { describe, expect, it } from "bun:test";
import {
	at,
	createTestAnalytics,
	journey,
	ORG_A,
	storeRef,
} from "../../testing/fixtures";
import { IndicatorFacts } from "./facts";

function setup() {
	const t = createTestAnalytics();
	return { t, facts: new IndicatorFacts(t) };
}

describe("IndicatorFacts", () => {
	it("request: default days, explicit dates and filters", () => {
		const { facts } = setup();
		expect(facts.request({}, 30)).toMatchObject({
			period: { from: "2026-10-12", to: "2026-11-10", days: 30 },
			filters: { storeId: null, origin: "all" },
			today: "2026-11-10",
		});
		expect(facts.request({ from: "2026-11-01" }, 7).period).toMatchObject({
			from: "2026-11-01",
			to: "2026-11-10",
		});
	});

	it("selection: active stores, or the chosen store whatever its status", async () => {
		const { t, facts } = setup();
		const old = t.stores.add(ORG_A, storeRef(1, { status: "inactive" }));
		const open = t.stores.add(ORG_A, storeRef(2));
		expect(await facts.selection(ORG_A, null)).toEqual({
			stores: [open],
			storeIds: undefined,
		});
		expect(await facts.selection(ORG_A, old.id)).toEqual({
			stores: [old],
			storeIds: [old.id],
		});
	});

	it("adds stores known only from journeys, without asking when none is missing", async () => {
		const { t, facts } = setup();
		const a = t.stores.add(ORG_A, storeRef(1));
		const b = t.stores.add(ORG_A, storeRef(2, { status: "inactive" }));
		const journeys = [
			journey(a.id, at("2026-11-10")),
			journey(b.id, at("2026-11-10")),
		];
		expect(await facts.withJourneyStores(ORG_A, [a], journeys)).toEqual([a, b]);
		expect(await facts.withJourneyStores(ORG_A, [a, b], journeys)).toEqual([
			a,
			b,
		]);
	});

	it("offers and flows are empty without stores", async () => {
		const { facts } = setup();
		const none = { stores: [], storeIds: undefined };
		expect(await facts.offers(ORG_A, none, "2026-11-10")).toEqual([]);
		expect(await facts.flows(ORG_A, none, "2026-11-01", "2026-11-10")).toEqual(
			[],
		);
	});
});
