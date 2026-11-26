import type {
	AnalyticsRepositories,
	ContactDirectory,
	JourneyFact,
	KioskDirectory,
	KioskRef,
	NewContactFact,
	OfferCatalog,
	OfferSummary,
	StoreFlowRepository,
	StoreLookup,
	StoreRef,
	UnitOfWork,
} from "../core/ports";
import type { StoreDailyFlow } from "../core/store-flow/store-flow";

export { FixedClock, RecordingEventPublisher } from "@offer-hub/kernel/testing";

const key = (f: Pick<StoreDailyFlow, "organizationId" | "storeId" | "day">) =>
	`${f.organizationId}|${f.storeId}|${f.day}`;

export function createInMemoryFlowRepository(
	rows = new Map<string, StoreDailyFlow>(),
): StoreFlowRepository {
	return {
		async find(organizationId, storeId, day) {
			const row = rows.get(key({ organizationId, storeId, day }));
			return row ? { ...row } : null;
		},
		async upsert(flow) {
			rows.set(key(flow), { ...flow });
			return { ...flow };
		},
		async listRange(organizationId, query) {
			return [...rows.values()]
				.filter(
					(r) =>
						r.organizationId === organizationId &&
						(!query.storeIds || query.storeIds.includes(r.storeId)) &&
						r.day >= query.from &&
						r.day <= query.to,
				)
				.sort(
					(a, b) =>
						a.day.localeCompare(b.day) || a.storeId.localeCompare(b.storeId),
				)
				.map((r) => ({ ...r }));
		},
	};
}

/** Copies the rows on `run` and keeps them only when the work succeeds. */
export class InMemoryUnitOfWork implements UnitOfWork {
	readonly rows = new Map<string, StoreDailyFlow>();
	readonly repos: AnalyticsRepositories = {
		flows: createInMemoryFlowRepository(this.rows),
	};

	async run<T>(work: (repos: AnalyticsRepositories) => Promise<T>) {
		const draft = new Map(this.rows);
		const result = await work({ flows: createInMemoryFlowRepository(draft) });
		this.rows.clear();
		for (const [k, v] of draft) this.rows.set(k, v);
		return result;
	}
}

type Owned<T> = T & { organizationId: string };

/** store-network directory fake. */
export class FakeStoreLookup implements StoreLookup {
	readonly stores: Owned<StoreRef>[] = [];

	add(organizationId: string, store: StoreRef) {
		this.stores.push({ ...store, organizationId });
		return store;
	}

	private strip({ organizationId: _, ...store }: Owned<StoreRef>): StoreRef {
		return store;
	}

	async findStore(organizationId: string, storeId: string) {
		const store = this.stores.find(
			(s) => s.organizationId === organizationId && s.id === storeId,
		);
		return store ? this.strip(store) : null;
	}

	async findStores(organizationId: string, ids: string[]) {
		return this.stores
			.filter((s) => s.organizationId === organizationId && ids.includes(s.id))
			.map((s) => this.strip(s));
	}

	async listActive(organizationId: string) {
		return this.stores
			.filter(
				(s) => s.organizationId === organizationId && s.status === "active",
			)
			.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
			.map((s) => this.strip(s));
	}
}

/** kiosks directory fake: kiosks and journeys as the area would return them. */
export class FakeKioskDirectory implements KioskDirectory {
	readonly kiosks: Owned<KioskRef>[] = [];
	readonly journeys: Owned<JourneyFact>[] = [];

	addKiosk(organizationId: string, kiosk: KioskRef) {
		this.kiosks.push({ ...kiosk, organizationId });
		return kiosk;
	}

	addJourney(organizationId: string, journey: JourneyFact) {
		this.journeys.push({ ...journey, organizationId });
		return journey;
	}

	async listKiosks(organizationId: string, storeIds?: string[]) {
		return this.kiosks
			.filter(
				(k) =>
					k.organizationId === organizationId &&
					(!storeIds || storeIds.includes(k.storeId)),
			)
			.map(({ organizationId: _, ...k }) => k);
	}

	async journeyFacts(
		organizationId: string,
		query: Parameters<KioskDirectory["journeyFacts"]>[1],
	) {
		return this.journeys
			.filter(
				(j) =>
					j.organizationId === organizationId &&
					j.requestedAt >= query.from &&
					j.requestedAt <= query.to &&
					(!query.storeIds || query.storeIds.includes(j.storeId)) &&
					(!query.origin || j.origin === query.origin),
			)
			.map(({ organizationId: _, ...j }) => j);
	}
}

/** crm directory fake: contacts with their creation time. */
export class FakeContactDirectory implements ContactDirectory {
	readonly contacts: Owned<NewContactFact>[] = [];

	add(organizationId: string, contact: NewContactFact) {
		this.contacts.push({ ...contact, organizationId });
		return contact;
	}

	private of(organizationId: string, storeIds?: string[]) {
		return this.contacts.filter(
			(c) =>
				c.organizationId === organizationId &&
				(!storeIds || storeIds.includes(c.storeId)),
		);
	}

	async newContacts(
		organizationId: string,
		query: { storeIds?: string[]; from: Date; to: Date },
	) {
		return this.of(organizationId, query.storeIds)
			.filter((c) => c.createdAt >= query.from && c.createdAt <= query.to)
			.map(({ organizationId: _, ...c }) => c);
	}

	async baseCount(
		organizationId: string,
		query: { storeIds?: string[]; until: Date },
	) {
		return this.of(organizationId, query.storeIds).filter(
			(c) => c.createdAt <= query.until,
		).length;
	}
}

/** promotions catalog fake: active promotions/items per store and date. */
export class FakeOfferCatalog implements OfferCatalog {
	private readonly offers = new Map<string, OfferSummary>();

	set(organizationId: string, date: string, summary: OfferSummary) {
		this.offers.set(`${organizationId}|${summary.storeId}|${date}`, summary);
	}

	async activeSummary(
		organizationId: string,
		storeIds: string[],
		date: string,
	) {
		return storeIds.map(
			(storeId) =>
				this.offers.get(`${organizationId}|${storeId}|${date}`) ?? {
					storeId,
					promotions: 0,
					items: 0,
				},
		);
	}
}
