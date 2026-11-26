import { parse } from "@offer-hub/kernel";
import {
	brasiliaToday,
	dayEnd,
	dayStart,
	lastDays,
	type Period,
	type ResolvedPeriod,
	resolvePeriod,
} from "../period";
import type {
	Clock,
	ContactDirectory,
	JourneyFact,
	KioskDirectory,
	OfferCatalog,
	StoreLookup,
	StoreRef,
	UnitOfWork,
} from "../ports";
import { storeNotFound } from "../store-flow/store-flow.service";
import type { DashboardFilters, FlowFact } from "./dashboard";
import { indicatorsQuerySchema } from "./dashboard.schemas";

/** Ports the indicators read from (the other areas' public APIs). */
export type IndicatorDeps = {
	uow: UnitOfWork;
	clock: Clock;
	stores: StoreLookup;
	kiosks: KioskDirectory;
	contacts: ContactDirectory;
	offers: OfferCatalog;
};

export type Selection = {
	/** Active stores, or the one selected store (any status). */
	stores: StoreRef[];
	/** Undefined = every store of the organization. */
	storeIds: string[] | undefined;
};

export type IndicatorRequest = {
	period: ResolvedPeriod;
	filters: DashboardFilters;
	today: string;
};

/** Loads, from the ports, what the pure indicator functions need. */
export class IndicatorFacts {
	constructor(private readonly deps: IndicatorDeps) {}

	today(): string {
		return brasiliaToday(this.deps.clock.now());
	}

	/** Parses the query; missing dates → the last `defaultDays` days. */
	request(raw: unknown, defaultDays: number): IndicatorRequest {
		const query = parse(indicatorsQuerySchema, raw);
		const today = this.today();
		const fallback = lastDays(today, defaultDays);
		const period: Period = {
			from: query.from ?? fallback.from,
			to: query.to ?? fallback.to,
		};
		return {
			period: resolvePeriod(period),
			filters: { storeId: query.storeId ?? null, origin: query.origin },
			today,
		};
	}

	async selection(
		organizationId: string,
		storeId: string | null,
	): Promise<Selection> {
		if (storeId === null)
			return {
				stores: await this.deps.stores.listActive(organizationId),
				storeIds: undefined,
			};
		const store = await this.deps.stores.findStore(organizationId, storeId);
		if (!store) throw storeNotFound(storeId);
		return { stores: [store], storeIds: [storeId] };
	}

	/** Every journey of [from, to] (all origins) of the selection. */
	journeys(
		organizationId: string,
		selection: Selection,
		from: string,
		to: string,
	): Promise<JourneyFact[]> {
		return this.deps.kiosks.journeyFacts(organizationId, {
			from: dayStart(from),
			to: dayEnd(to),
			storeIds: selection.storeIds,
		});
	}

	/** Stores of the selection plus the ones only known from journeys. */
	async withJourneyStores(
		organizationId: string,
		stores: StoreRef[],
		journeys: JourneyFact[],
	): Promise<StoreRef[]> {
		const known = new Set(stores.map((s) => s.id));
		const missing = [
			...new Set(journeys.map((j) => j.storeId).filter((id) => !known.has(id))),
		];
		if (missing.length === 0) return stores;
		return [
			...stores,
			...(await this.deps.stores.findStores(organizationId, missing)),
		];
	}

	contacts(
		organizationId: string,
		selection: Selection,
		from: string,
		to: string,
	) {
		return this.deps.contacts.newContacts(organizationId, {
			storeIds: selection.storeIds,
			from: dayStart(from),
			to: dayEnd(to),
		});
	}

	baseCount(organizationId: string, selection: Selection, until: string) {
		return this.deps.contacts.baseCount(organizationId, {
			storeIds: selection.storeIds,
			until: dayEnd(until),
		});
	}

	kioskList(organizationId: string, selection: Selection) {
		return this.deps.kiosks.listKiosks(organizationId, selection.storeIds);
	}

	async offers(organizationId: string, selection: Selection, today: string) {
		const ids = selection.stores.map((s) => s.id);
		if (ids.length === 0) return [];
		return this.deps.offers.activeSummary(organizationId, ids, today);
	}

	async flows(
		organizationId: string,
		selection: Selection,
		from: string,
		to: string,
	): Promise<FlowFact[]> {
		const storeIds = selection.stores.map((s) => s.id);
		if (storeIds.length === 0) return [];
		const rows = await this.deps.uow.repos.flows.listRange(organizationId, {
			storeIds,
			from,
			to,
		});
		return rows.map((r) => ({
			storeId: r.storeId,
			day: r.day,
			coupons: r.coupons,
		}));
	}
}
