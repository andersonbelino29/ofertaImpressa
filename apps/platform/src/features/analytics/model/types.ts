import type {
	DailyPoint,
	DashboardOrigin,
} from "@/features/dashboard/model/types";

/** Wire shapes of analytics `performance` (dates as ISO strings). */
export type PerformanceQuery = {
	from: string;
	to: string;
	storeId?: string;
	origin: DashboardOrigin;
};

export type PerformanceFilters = {
	storeId: string | null;
	origin: DashboardOrigin;
};

export type StorePerformanceRow = {
	storeId: string;
	name: string;
	status: "active" | "inactive";
	logoUrl: string | null;
	primaryColor: string;
	city: string | null;
	state: string | null;
	impressions: number;
	newContacts: number;
	conversionRate: number | null;
	activeKiosks: number;
	totalKiosks: number;
	share: number | null;
};

export type StoresPerformanceData = {
	period: { from: string; to: string };
	filters: PerformanceFilters;
	totals: {
		stores: number;
		impressions: number;
		newContacts: number;
		conversionRate: number | null;
	};
	stores: StorePerformanceRow[];
	daily: DailyPoint[];
};

export type KioskStatus = "pending_activation" | "active" | "inactive";

export type KioskPerformanceRow = {
	kioskId: string;
	name: string;
	storeId: string;
	storeName: string;
	code: string | null;
	status: KioskStatus;
	lastSeenAt: string | null;
	impressions: number;
	newContacts: number;
};

export type RecentActivity = {
	journeyId: string;
	storeId: string;
	storeName: string;
	kioskId: string | null;
	kioskName: string | null;
	origin: "station" | "simulation";
	requestedAt: string;
};

export type KiosksPerformanceData = {
	period: { from: string; to: string };
	filters: PerformanceFilters;
	totals: {
		kiosks: number;
		active: number;
		inactive: number;
		impressions: number;
		newContacts: number;
		conversionRate: number | null;
	};
	kiosks: KioskPerformanceRow[];
	unattributedImpressions: number;
	recent: RecentActivity[];
};

export type EngagementToday = {
	interactions: number;
	yes: number;
	registered: number;
	conversionRate: number;
	recurrenceRate: number;
};
