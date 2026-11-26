import type {
	Clock,
	EventPublisher as KernelEventPublisher,
} from "@offer-hub/kernel";
import type { StoreDailyFlow } from "./store-flow/store-flow";

export type { Clock };

// ─── Own storage ────────────────────────────────────────────────────────────

export type FlowRangeQuery = {
	/** Undefined = every store of the organization. */
	storeIds?: string[];
	from: string;
	to: string;
};

export interface StoreFlowRepository {
	find(
		organizationId: string,
		storeId: string,
		day: string,
	): Promise<StoreDailyFlow | null>;
	/** Inserts or **replaces** the value of (store, day). */
	upsert(flow: StoreDailyFlow): Promise<StoreDailyFlow>;
	/** Rows of [from, to] (inclusive), by day then store. */
	listRange(
		organizationId: string,
		query: FlowRangeQuery,
	): Promise<StoreDailyFlow[]>;
}

export type AnalyticsRepositories = { flows: StoreFlowRepository };

export interface UnitOfWork {
	readonly repos: AnalyticsRepositories;
	run<T>(work: (repos: AnalyticsRepositories) => Promise<T>): Promise<T>;
}

export type AnalyticsEvents = {
	"store_flow.saved": {
		storeId: string;
		day: string;
		coupons: number;
		/** Value replaced by this save (null when the day had none). */
		previous: number | null;
	};
};

export type EventPublisher = KernelEventPublisher<AnalyticsEvents>;

// ─── Other areas (only what analytics reads; wired in services.ts) ──────────

/** store-network `StoreSummary`, reduced to what the screens show. */
export type StoreRef = {
	id: string;
	name: string;
	status: "active" | "inactive";
	primaryColor: string;
	logoUrl: string | null;
	city: string | null;
	state: string | null;
};

/** store-network `StoreDirectory`. */
export interface StoreLookup {
	findStore(organizationId: string, storeId: string): Promise<StoreRef | null>;
	findStores(organizationId: string, ids: string[]): Promise<StoreRef[]>;
	/** Active stores, by name. */
	listActive(organizationId: string): Promise<StoreRef[]>;
}

export type KioskStatus = "pending_activation" | "active" | "inactive";

export type KioskRef = {
	id: string;
	storeId: string;
	name: string;
	code: string | null;
	status: KioskStatus;
	lastSeenAt: Date | null;
};

export type JourneyOrigin = "station" | "simulation";
export type JourneyChoice = "yes" | "no" | "registered";

export type JourneyFact = {
	id: string;
	storeId: string;
	kioskId: string | null;
	origin: JourneyOrigin;
	requestedAt: Date;
	choice: JourneyChoice | null;
	contactId: string | null;
	newContact: boolean;
};

/** kiosks `KioskDirectory`. */
export interface KioskDirectory {
	listKiosks(organizationId: string, storeIds?: string[]): Promise<KioskRef[]>;
	journeyFacts(
		organizationId: string,
		query: {
			from: Date;
			to: Date;
			storeIds?: string[];
			origin?: JourneyOrigin;
		},
	): Promise<JourneyFact[]>;
}

export type ContactSource = "kiosk" | "simulation" | "import" | "manual";

export type NewContactFact = {
	id: string;
	storeId: string;
	source: ContactSource;
	createdAt: Date;
};

/** crm `ContactDirectory`. */
export interface ContactDirectory {
	newContacts(
		organizationId: string,
		query: { storeIds?: string[]; from: Date; to: Date },
	): Promise<NewContactFact[]>;
	baseCount(
		organizationId: string,
		query: { storeIds?: string[]; until: Date },
	): Promise<number>;
}

export type OfferSummary = {
	storeId: string;
	promotions: number;
	items: number;
};

/** promotions `OfferCatalog`. */
export interface OfferCatalog {
	activeSummary(
		organizationId: string,
		storeIds: string[],
		date: string,
	): Promise<OfferSummary[]>;
}
