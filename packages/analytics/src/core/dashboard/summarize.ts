import { datesBetween, localHour, localWeekday } from "@offer-hub/kernel";
import type { ResolvedPeriod } from "../period";
import type { JourneyFact, StoreRef } from "../ports";
import type {
	Behavior,
	CountKpi,
	DashboardFacts,
	DashboardFilters,
	DashboardKpis,
	DashboardOverview,
	FlowFact,
	FlowNote,
	Funnel,
	HeatmapRow,
	HourBucket,
	Insight,
	StoreRanking,
} from "./dashboard";
import {
	CURRENT,
	countBy,
	countedContacts,
	dailyPoints,
	journeysOf,
	ratio,
	variation,
} from "./metrics";

/** Insights shown at most ("Top insights e ações recomendadas"). */
export const MAX_INSIGHTS = 4;
/** Stores (rows) of the weekday heatmap. */
export const HEATMAP_STORES = 6;

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

function countKpi(
	current: number,
	previous: number,
	impressions: number,
): CountKpi {
	return {
		value: current,
		previous,
		variation: variation(current, previous),
		rate: ratio(current, impressions),
	};
}

/**
 * Print/flow rate: only when every monitored store has a value for every day
 * of the period and the sum is above zero; it may exceed 100%.
 */
function flowRate(
	impressions: number,
	flows: FlowFact[],
	storeIds: string[],
	period: ResolvedPeriod,
): { flowRate: number | null; flowNote: FlowNote | null } {
	const days = new Set(datesBetween(period.from, period.to));
	const wanted = new Set(storeIds);
	const rows = new Map<string, number>();
	for (const flow of flows) {
		if (wanted.has(flow.storeId) && days.has(flow.day))
			rows.set(`${flow.storeId}|${flow.day}`, flow.coupons);
	}
	if (storeIds.length === 0 || rows.size < storeIds.length * days.size)
		return { flowRate: null, flowNote: "incomplete" };
	const coupons = sum([...rows.values()]);
	if (coupons === 0) return { flowRate: null, flowNote: "zero" };
	return { flowRate: (impressions / coupons) * 100, flowNote: null };
}

function behaviorOf(journeys: JourneyFact[]): Behavior {
	const accepted = journeys.filter((j) => j.choice === "yes").length;
	const registered = journeys.filter((j) => j.choice === "registered").length;
	const declined = journeys.filter((j) => j.choice === "no").length;
	const answered = accepted + registered + declined;
	return {
		accepted,
		registered,
		declined,
		unanswered: journeys.length - answered,
		answered,
		recurrenceRate: ratio(registered, answered),
	};
}

function hoursOf(journeys: JourneyFact[]): HourBucket[] {
	const counts = countBy(journeys, (j) => String(localHour(j.requestedAt)));
	return Array.from({ length: 24 }, (_, hour) => ({
		hour,
		impressions: counts.get(String(hour)) ?? 0,
	}));
}

function rankingOf(
	stores: StoreRef[],
	selected: (store: StoreRef) => boolean,
	journeys: JourneyFact[],
	contactsByStore: Map<string, number>,
	offersByStore: Map<string, number>,
): StoreRanking[] {
	const impressions = countBy(journeys, (j) => j.storeId);
	const names = new Map(stores.map((s) => [s.id, s.name]));
	const ids = new Set(stores.filter(selected).map((s) => s.id));
	for (const id of impressions.keys()) ids.add(id);
	return [...ids]
		.map((storeId) => ({
			storeId,
			name: names.get(storeId) ?? "Loja removida",
			impressions: impressions.get(storeId) ?? 0,
			newContacts: contactsByStore.get(storeId) ?? 0,
			activeOffers: offersByStore.get(storeId) ?? 0,
		}))
		.sort(
			(a, b) =>
				b.impressions - a.impressions ||
				b.newContacts - a.newContacts ||
				a.name.localeCompare(b.name, "pt-BR"),
		);
}

function heatmapOf(
	ranking: StoreRanking[],
	journeys: JourneyFact[],
): { rows: HeatmapRow[]; max: number } {
	const rows = ranking.slice(0, HEATMAP_STORES).map((store) => {
		const weekdays = [0, 0, 0, 0, 0, 0, 0];
		for (const journey of journeys) {
			if (journey.storeId !== store.storeId) continue;
			const weekday = localWeekday(journey.requestedAt);
			weekdays[weekday] = (weekdays[weekday] ?? 0) + 1;
		}
		return { storeId: store.storeId, name: store.name, weekdays };
	});
	return { rows, max: Math.max(0, ...rows.flatMap((r) => r.weekdays)) };
}

function insightsOf(
	storesWithoutOffers: StoreRef[],
	inactiveKiosks: DashboardFacts["kiosks"],
	hours: HourBucket[],
	ranking: StoreRanking[],
): Insight[] {
	const insights: Insight[] = [
		...storesWithoutOffers.map(
			(store): Insight => ({
				kind: "store_without_offers",
				storeId: store.id,
				name: store.name,
			}),
		),
		...inactiveKiosks.map(
			(kiosk): Insight => ({
				kind: "inactive_kiosk",
				kioskId: kiosk.id,
				name: kiosk.name,
				storeId: kiosk.storeId,
			}),
		),
	];
	const peak = hours.reduce(
		(best, bucket) => (bucket.impressions > best.impressions ? bucket : best),
		{ hour: 0, impressions: 0 },
	);
	if (peak.impressions > 0)
		insights.push({
			kind: "peak_hour",
			hour: peak.hour,
			impressions: peak.impressions,
		});
	const leader = ranking[0];
	if (leader && leader.impressions > 0)
		insights.push({
			kind: "leader",
			storeId: leader.storeId,
			name: leader.name,
			impressions: leader.impressions,
			newContacts: leader.newContacts,
		});
	return insights.slice(0, MAX_INSIGHTS);
}

/**
 * The Dashboard Executivo, from facts already loaded (pure). `today` is the
 * Brasília date of "now" (offers, kiosks and the flow card are snapshots).
 */
export function summarize(
	facts: DashboardFacts,
	period: ResolvedPeriod,
	filters: DashboardFilters,
	today: string,
): DashboardOverview {
	const selected = (store: StoreRef) =>
		filters.storeId === null || store.id === filters.storeId;
	const monitored = facts.stores.filter(
		(s) => s.status === "active" && selected(s),
	);
	const kiosks = facts.kiosks.filter(
		(k) => filters.storeId === null || k.storeId === filters.storeId,
	);
	const offers = facts.offers.filter(
		(o) => filters.storeId === null || o.storeId === filters.storeId,
	);

	const current = journeysOf(facts.journeys, period, filters);
	const previous = journeysOf(facts.journeys, period.previous, filters);
	const contacts = countedContacts(facts.contacts, current, period, filters);
	const previousContacts = countedContacts(
		facts.contacts,
		previous,
		period.previous,
		filters,
	);
	const choice = (journeys: JourneyFact[], value: JourneyFact["choice"]) =>
		journeys.filter((j) => j.choice === value).length;

	const impressions = current.length;
	const offersByStore = new Map(offers.map((o) => [o.storeId, o.promotions]));
	const activeKiosks = kiosks.filter((k) => k.status === "active");
	const inactiveKiosks = kiosks.filter((k) => k.status !== "active");
	const storesWithoutOffers = monitored.filter(
		(s) => (offersByStore.get(s.id) ?? 0) === 0,
	);

	const kpis: DashboardKpis = {
		impressions: {
			value: impressions,
			previous: previous.length,
			variation: variation(impressions, previous.length),
			...flowRate(
				impressions,
				facts.flows,
				monitored.map((s) => s.id),
				period,
			),
		},
		newContacts: countKpi(
			contacts.length,
			previousContacts.length,
			impressions,
		),
		declined: countKpi(
			choice(current, "no"),
			choice(previous, "no"),
			impressions,
		),
		registered: countKpi(
			choice(current, "registered"),
			choice(previous, "registered"),
			impressions,
		),
		activeOffers: {
			promotions: sum(offers.map((o) => o.promotions)),
			items: sum(offers.map((o) => o.items)),
			variation: CURRENT,
		},
		monitoredStores: { value: monitored.length, variation: CURRENT },
		kiosks: {
			active: activeKiosks.length,
			total: kiosks.length,
			variation: CURRENT,
		},
		contactsBase: {
			value: facts.base.current,
			previous: facts.base.previous,
			variation: variation(facts.base.current, facts.base.previous),
		},
	};

	const behavior = behaviorOf(current);
	const funnel: Funnel = {
		impressions,
		answered: behavior.answered,
		accepted: behavior.accepted,
		newContacts: contacts.length,
		registered: behavior.registered,
	};
	const hours = hoursOf(current);
	const ranking = rankingOf(
		facts.stores,
		(s) => s.status === "active" && selected(s),
		current,
		countBy(contacts, (c) => c.storeId),
		offersByStore,
	);

	return {
		period: {
			from: period.from,
			to: period.to,
			days: period.days,
			previousFrom: period.previous.from,
			previousTo: period.previous.to,
		},
		filters,
		today,
		flowToday: {
			coupons: sum(
				facts.flowsToday
					.filter(
						(f) =>
							f.day === today &&
							(filters.storeId === null || f.storeId === filters.storeId),
					)
					.map((f) => f.coupons),
			),
		},
		kpis,
		daily: dailyPoints(period, current, contacts),
		funnel,
		behavior,
		hours,
		heatmap: heatmapOf(ranking, current),
		ranking,
		insights: insightsOf(storesWithoutOffers, inactiveKiosks, hours, ranking),
		alerts: {
			storesWithoutOffers: storesWithoutOffers.length,
			inactiveKiosks: inactiveKiosks.length,
		},
	};
}
