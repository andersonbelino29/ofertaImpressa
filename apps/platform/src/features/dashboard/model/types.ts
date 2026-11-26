/**
 * Wire shapes of `GET /v1/analytics/dashboard` (analytics `DashboardOverview`,
 * dates as ISO strings).
 */
export const DASHBOARD_ORIGINS = ["all", "station", "simulation"] as const;
export type DashboardOrigin = (typeof DASHBOARD_ORIGINS)[number];

export type Variation =
	| { kind: "up" | "down"; percent: number }
	| { kind: "new" | "none" | "current"; percent: null };

export type CountKpi = {
	value: number;
	previous: number;
	variation: Variation;
	rate: number;
};

export type FlowNote = "incomplete" | "zero";

export type DashboardKpis = {
	impressions: {
		value: number;
		previous: number;
		variation: Variation;
		flowRate: number | null;
		flowNote: FlowNote | null;
	};
	newContacts: CountKpi;
	declined: CountKpi;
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
	registered: number;
};

export type Behavior = {
	accepted: number;
	registered: number;
	declined: number;
	unanswered: number;
	answered: number;
	recurrenceRate: number;
};

export type HourBucket = { hour: number; impressions: number };

export type HeatmapRow = { storeId: string; name: string; weekdays: number[] };

export type StoreRanking = {
	storeId: string;
	name: string;
	impressions: number;
	newContacts: number;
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
	filters: { storeId: string | null; origin: DashboardOrigin };
	today: string;
	flowToday: { coupons: number };
	kpis: DashboardKpis;
	daily: DailyPoint[];
	funnel: Funnel;
	behavior: Behavior;
	hours: HourBucket[];
	heatmap: { rows: HeatmapRow[]; max: number };
	ranking: StoreRanking[];
	insights: Insight[];
	alerts: { storesWithoutOffers: number; inactiveKiosks: number };
};

export type DashboardQuery = {
	from: string;
	to: string;
	storeId?: string;
	origin: DashboardOrigin;
};

export type StoreFlow = {
	storeId: string;
	day: string;
	coupons: number | null;
	updatedAt: string | null;
};

export type StoreFlowInput = { storeId: string; day: string; coupons: number };
