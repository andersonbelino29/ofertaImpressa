import { parse } from "@offer-hub/kernel";
import { engagementTodayQuerySchema } from "../dashboard/dashboard.schemas";
import {
	type IndicatorDeps,
	IndicatorFacts,
	type IndicatorRequest,
} from "../dashboard/facts";
import {
	type EngagementToday,
	engagementToday,
	type KiosksPerformance,
	kiosksPerformance,
	type PerformanceFacts,
	type StoresPerformance,
	storesPerformance,
} from "./performance";

/** Default period of Lojas and Totens: the last 30 days. */
export const PERFORMANCE_DEFAULT_DAYS = 30;

export class PerformanceService {
	private readonly facts: IndicatorFacts;

	constructor(deps: IndicatorDeps) {
		this.facts = new IndicatorFacts(deps);
	}

	private async load(
		organizationId: string,
		raw: unknown,
	): Promise<IndicatorRequest & { facts: PerformanceFacts }> {
		const request = this.facts.request(raw, PERFORMANCE_DEFAULT_DAYS);
		const { period, filters } = request;
		const f = this.facts;
		const selection = await f.selection(organizationId, filters.storeId);
		const [journeys, contacts, kiosks] = await Promise.all([
			f.journeys(organizationId, selection, period.from, period.to),
			f.contacts(organizationId, selection, period.from, period.to),
			f.kioskList(organizationId, selection),
		]);
		const stores = await f.withJourneyStores(
			organizationId,
			selection.stores,
			journeys,
		);
		return { ...request, facts: { stores, journeys, contacts, kiosks } };
	}

	/** Lojas: per-store impressions, contacts, conversion, kiosks and share. */
	async stores(
		organizationId: string,
		raw: unknown,
	): Promise<StoresPerformance> {
		const { facts, period, filters } = await this.load(organizationId, raw);
		return storesPerformance(
			facts,
			{ from: period.from, to: period.to },
			filters,
		);
	}

	/** Totens: per-kiosk impressions, contacts, last seen and recent activity. */
	async kiosks(
		organizationId: string,
		raw: unknown,
	): Promise<KiosksPerformance> {
		const { facts, period, filters } = await this.load(organizationId, raw);
		return kiosksPerformance(
			facts,
			{ from: period.from, to: period.to },
			filters,
		);
	}

	/** Contatos: "Conversão hoje" and "Recorrência hoje" (Brasília). */
	async engagementToday(
		organizationId: string,
		raw: unknown,
	): Promise<EngagementToday> {
		const query = parse(engagementTodayQuerySchema, raw);
		const storeId = query.storeId ?? null;
		const today = this.facts.today();
		const selection = await this.facts.selection(organizationId, storeId);
		const journeys = await this.facts.journeys(
			organizationId,
			selection,
			today,
			today,
		);
		return engagementToday(journeys, today, storeId);
	}
}
