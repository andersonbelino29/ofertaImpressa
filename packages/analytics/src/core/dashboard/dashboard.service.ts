import type { DashboardOverview } from "./dashboard";
import { type IndicatorDeps, IndicatorFacts } from "./facts";
import { summarize } from "./summarize";

/** Default period of the Dashboard: the last 7 days. */
export const DASHBOARD_DEFAULT_DAYS = 7;

export class DashboardService {
	private readonly facts: IndicatorFacts;

	constructor(deps: IndicatorDeps) {
		this.facts = new IndicatorFacts(deps);
	}

	/**
	 * Dashboard Executivo for `{from, to, storeId?, origin}` (period ≤ 366
	 * days, compared with the previous period of the same length).
	 */
	async overview(
		organizationId: string,
		raw: unknown,
	): Promise<DashboardOverview> {
		const { period, filters, today } = this.facts.request(
			raw,
			DASHBOARD_DEFAULT_DAYS,
		);
		const f = this.facts;
		const selection = await f.selection(organizationId, filters.storeId);
		const [journeys, contacts, current, previous, flows, flowsToday] =
			await Promise.all([
				f.journeys(organizationId, selection, period.previous.from, period.to),
				f.contacts(organizationId, selection, period.previous.from, period.to),
				f.baseCount(organizationId, selection, period.to),
				f.baseCount(organizationId, selection, period.previous.to),
				f.flows(organizationId, selection, period.from, period.to),
				f.flows(organizationId, selection, today, today),
			]);
		const [stores, offers, kiosks] = await Promise.all([
			f.withJourneyStores(organizationId, selection.stores, journeys),
			f.offers(organizationId, selection, today),
			f.kioskList(organizationId, selection),
		]);
		return summarize(
			{
				stores,
				journeys,
				contacts,
				base: { current, previous },
				flows,
				flowsToday,
				offers,
				kiosks,
			},
			period,
			filters,
			today,
		);
	}
}
