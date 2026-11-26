import type {
	JourneyFact,
	KioskRef,
	NewContactFact,
	OfferSummary,
	StoreRef,
} from "../ports";

export const DASHBOARD_ORIGINS = ["all", "station", "simulation"] as const;
/** `all` · `station` (Totens físicos) · `simulation` (Simulações). */
export type DashboardOrigin = (typeof DASHBOARD_ORIGINS)[number];

export type DashboardFilters = {
	/** Null = every store ("Todas as lojas"). */
	storeId: string | null;
	origin: DashboardOrigin;
};

export type FlowFact = { storeId: string; day: string; coupons: number };

/**
 * Everything the engine needs, already limited to the selected stores (or
 * all of them). Journeys and contacts cover the previous period too.
 */
export type DashboardFacts = {
	/** Stores of the selection plus any store with journeys (for names). */
	stores: StoreRef[];
	/** Every origin; the engine applies the origin filter. */
	journeys: JourneyFact[];
	/** CRM contacts created from the previous period's start to the end. */
	contacts: NewContactFact[];
	/** CRM base (not deleted) at the end of the period and of the previous one. */
	base: { current: number; previous: number };
	/** Fluxo da loja of the period's days. */
	flows: FlowFact[];
	/** Fluxo da loja of today (hero card). */
	flowsToday: FlowFact[];
	/** Active offers today, per selected store. */
	offers: OfferSummary[];
	kiosks: KioskRef[];
};

/**
 * Change vs the previous period: `up`/`down` with the percentage, `new`
 * ("Novo movimento": nothing before, something now), `none` ("Sem variação")
 * or `current` ("Estado atual": a snapshot with no history).
 */
export type Variation =
	| { kind: "up" | "down"; percent: number }
	| { kind: "new" | "none" | "current"; percent: null };

export type CountKpi = {
	value: number;
	previous: number;
	variation: Variation;
	/** Percentage of the period's impressions (0 when there are none). */
	rate: number;
};

/** Why the print/flow rate is not shown. */
export type FlowNote = "incomplete" | "zero";

export type DashboardKpis = {
	impressions: {
		value: number;
		previous: number;
		variation: Variation;
		/** Impressions ÷ coupons × 100; may exceed 100. Null with `flowNote`. */
		flowRate: number | null;
		flowNote: FlowNote | null;
	};
	newContacts: CountKpi;
	/** Journeys answered "NÃO". */
	declined: CountKpi;
	/** Journeys answered "JÁ SOU CADASTRADO". */
	registered: CountKpi;
	activeOffers: { promotions: number; items: number; variation: Variation };
	monitoredStores: { value: number; variation: Variation };
	kiosks: { active: number; total: number; variation: Variation };
	contactsBase: { value: number; previous: number; variation: Variation };
};

export type DailyPoint = {
	day: string;
	impressions: number;
	newContacts: number;
};

export type Funnel = {
	impressions: number;
	answered: number;
	accepted: number;
	newContacts: number;
	/** "Já sou cadastrado" answers (footnote). */
	registered: number;
};

export type Behavior = {
	accepted: number;
	registered: number;
	declined: number;
	unanswered: number;
	/** Center of the donut. */
	answered: number;
	/** Registered ÷ answered × 100 (0 without answers). */
	recurrenceRate: number;
};

export type HourBucket = { hour: number; impressions: number };

export type HeatmapRow = {
	storeId: string;
	name: string;
	/** Monday = 0 … Sunday = 6. */
	weekdays: number[];
};

export type StoreRanking = {
	storeId: string;
	name: string;
	impressions: number;
	newContacts: number;
	/** Active promotions today. */
	activeOffers: number;
};

export type Insight =
	| { kind: "store_without_offers"; storeId: string; name: string }
	| { kind: "inactive_kiosk"; kioskId: string; name: string; storeId: string }
	| { kind: "peak_hour"; hour: number; impressions: number }
	| {
			kind: "leader";
			storeId: string;
			name: string;
			impressions: number;
			newContacts: number;
	  };

export type DashboardOverview = {
	period: {
		from: string;
		to: string;
		days: number;
		previousFrom: string;
		previousTo: string;
	};
	filters: DashboardFilters;
	today: string;
	/** Σ coupons of today for the selection ("Fluxo da loja · hoje"). */
	flowToday: { coupons: number };
	kpis: DashboardKpis;
	daily: DailyPoint[];
	funnel: Funnel;
	behavior: Behavior;
	hours: HourBucket[];
	heatmap: { rows: HeatmapRow[]; max: number };
	/** Every store, most impressions first. */
	ranking: StoreRanking[];
	insights: Insight[];
	/** Bell: stores without offers + inactive kiosks. */
	alerts: { storesWithoutOffers: number; inactiveKiosks: number };
};

/** Rows of the CSV export: `Loja;Impressões;Novos cadastros;Ofertas vigentes`. */
export const DASHBOARD_CSV_HEADER = [
	"Loja",
	"Impressões",
	"Novos cadastros",
	"Ofertas vigentes",
];

export function dashboardCsvRows(
	overview: DashboardOverview,
): (string | number)[][] {
	return overview.ranking.map((store) => [
		store.name,
		store.impressions,
		store.newContacts,
		store.activeOffers,
	]);
}

export function dashboardCsvFilename(period: { from: string; to: string }) {
	return `OfertaHub_${period.from}_${period.to}.csv`;
}
