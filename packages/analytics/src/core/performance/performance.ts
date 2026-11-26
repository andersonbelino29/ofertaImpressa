import { localDate } from "@offer-hub/kernel";
import type { DailyPoint, DashboardOrigin } from "../dashboard/dashboard";
import {
	countBy,
	countedContacts,
	dailyPoints,
	journeysOf,
	ratio,
} from "../dashboard/metrics";
import type { Period } from "../period";
import type {
	JourneyFact,
	JourneyOrigin,
	KioskRef,
	KioskStatus,
	NewContactFact,
	StoreRef,
} from "../ports";

export type PerformanceFilters = {
	storeId: string | null;
	origin: DashboardOrigin;
};

/** Facts of the period only (no previous period on these screens). */
export type PerformanceFacts = {
	stores: StoreRef[];
	journeys: JourneyFact[];
	contacts: NewContactFact[];
	kiosks: KioskRef[];
};

export type StorePerformanceRow = {
	storeId: string;
	name: string;
	status: StoreRef["status"];
	logoUrl: string | null;
	primaryColor: string;
	city: string | null;
	state: string | null;
	impressions: number;
	newContacts: number;
	/** New contacts ÷ impressions × 100; null without impressions ("—"). */
	conversionRate: number | null;
	activeKiosks: number;
	totalKiosks: number;
	/** Share of the selection's impressions × 100 (null without impressions). */
	share: number | null;
};

export type StoresPerformance = {
	period: Period;
	filters: PerformanceFilters;
	totals: {
		/** Active stores in the selection ("Lojas na seleção"). */
		stores: number;
		impressions: number;
		newContacts: number;
		conversionRate: number | null;
	};
	/** Active stores of the selection plus stores with impressions. */
	stores: StorePerformanceRow[];
	daily: DailyPoint[];
};

export type KioskPerformanceRow = {
	kioskId: string;
	name: string;
	storeId: string;
	storeName: string;
	code: string | null;
	status: KioskStatus;
	lastSeenAt: Date | null;
	impressions: number;
	/** `yes` journeys of this kiosk that created a contact. */
	newContacts: number;
};

export type RecentActivity = {
	journeyId: string;
	storeId: string;
	storeName: string;
	kioskId: string | null;
	kioskName: string | null;
	origin: JourneyOrigin;
	requestedAt: Date;
};

export type KiosksPerformance = {
	period: Period;
	filters: PerformanceFilters;
	totals: {
		/** "Totens instalados": every kiosk of the selection. */
		kiosks: number;
		/** "Totens habilitados". */
		active: number;
		/** Not enabled (inactive or pending activation). */
		inactive: number;
		impressions: number;
		newContacts: number;
		conversionRate: number | null;
	};
	kiosks: KioskPerformanceRow[];
	/** Impressions without an identified kiosk (old simulations). */
	unattributedImpressions: number;
	/** Last 5 journeys, newest first. */
	recent: RecentActivity[];
};

export type EngagementToday = {
	/** Journeys of today (Brasília), every origin. */
	interactions: number;
	yes: number;
	registered: number;
	/** yes ÷ interactions × 100 (0 without interactions). */
	conversionRate: number;
	/** registered ÷ interactions × 100 (0 without interactions). */
	recurrenceRate: number;
};

const conversion = (contacts: number, impressions: number) =>
	impressions === 0 ? null : (contacts / impressions) * 100;

const storeName = (stores: Map<string, StoreRef>, id: string) =>
	stores.get(id)?.name ?? "Loja removida";

/** Lojas page: one row per store, totals and daily evolution. */
export function storesPerformance(
	facts: PerformanceFacts,
	period: Period,
	filters: PerformanceFilters,
): StoresPerformance {
	const journeys = journeysOf(facts.journeys, period, filters);
	const contacts = countedContacts(facts.contacts, journeys, period, filters);
	const byId = new Map(facts.stores.map((s) => [s.id, s]));
	const impressionsBy = countBy(journeys, (j) => j.storeId);
	const contactsBy = countBy(contacts, (c) => c.storeId);

	const ids = new Set(
		facts.stores
			.filter(
				(s) =>
					(filters.storeId === null || s.id === filters.storeId) &&
					(s.status === "active" || impressionsBy.has(s.id)),
			)
			.map((s) => s.id),
	);
	for (const id of impressionsBy.keys()) ids.add(id);

	const total = journeys.length;
	const rows = [...ids].map((id): StorePerformanceRow => {
		const store = byId.get(id);
		const impressions = impressionsBy.get(id) ?? 0;
		const newContacts = contactsBy.get(id) ?? 0;
		const kiosks = facts.kiosks.filter((k) => k.storeId === id);
		return {
			storeId: id,
			name: storeName(byId, id),
			status: store?.status ?? "inactive",
			logoUrl: store?.logoUrl ?? null,
			primaryColor: store?.primaryColor ?? "#078738",
			city: store?.city ?? null,
			state: store?.state ?? null,
			impressions,
			newContacts,
			conversionRate: conversion(newContacts, impressions),
			activeKiosks: kiosks.filter((k) => k.status === "active").length,
			totalKiosks: kiosks.length,
			share: total === 0 ? null : (impressions / total) * 100,
		};
	});
	rows.sort(
		(a, b) =>
			b.impressions - a.impressions ||
			b.newContacts - a.newContacts ||
			a.name.localeCompare(b.name, "pt-BR"),
	);

	return {
		period,
		filters,
		totals: {
			stores: facts.stores.filter(
				(s) =>
					s.status === "active" &&
					(filters.storeId === null || s.id === filters.storeId),
			).length,
			impressions: total,
			newContacts: contacts.length,
			conversionRate: conversion(contacts.length, total),
		},
		stores: rows,
		daily: dailyPoints(period, journeys, contacts),
	};
}

/** Totens page: one row per kiosk, totals and recent activity. */
export function kiosksPerformance(
	facts: PerformanceFacts,
	period: Period,
	filters: PerformanceFilters,
): KiosksPerformance {
	const journeys = journeysOf(facts.journeys, period, filters);
	const contacts = countedContacts(facts.contacts, journeys, period, filters);
	const stores = new Map(facts.stores.map((s) => [s.id, s]));
	const kiosks = facts.kiosks.filter(
		(k) => filters.storeId === null || k.storeId === filters.storeId,
	);
	const kioskNames = new Map(kiosks.map((k) => [k.id, k.name]));
	const impressionsBy = countBy(journeys, (j) => j.kioskId ?? "");
	const contactsBy = countBy(
		journeys.filter((j) => j.choice === "yes" && j.newContact),
		(j) => j.kioskId ?? "",
	);

	const rows = kiosks
		.map(
			(kiosk): KioskPerformanceRow => ({
				kioskId: kiosk.id,
				name: kiosk.name,
				storeId: kiosk.storeId,
				storeName: storeName(stores, kiosk.storeId),
				code: kiosk.code,
				status: kiosk.status,
				lastSeenAt: kiosk.lastSeenAt,
				impressions: impressionsBy.get(kiosk.id) ?? 0,
				newContacts: contactsBy.get(kiosk.id) ?? 0,
			}),
		)
		.sort(
			(a, b) =>
				b.impressions - a.impressions || a.name.localeCompare(b.name, "pt-BR"),
		);

	const recent = [...journeys]
		.sort((a, b) => b.requestedAt.getTime() - a.requestedAt.getTime())
		.slice(0, 5)
		.map(
			(j): RecentActivity => ({
				journeyId: j.id,
				storeId: j.storeId,
				storeName: storeName(stores, j.storeId),
				kioskId: j.kioskId,
				kioskName: j.kioskId ? (kioskNames.get(j.kioskId) ?? null) : null,
				origin: j.origin,
				requestedAt: j.requestedAt,
			}),
		);

	const active = kiosks.filter((k) => k.status === "active").length;
	return {
		period,
		filters,
		totals: {
			kiosks: kiosks.length,
			active,
			inactive: kiosks.length - active,
			impressions: journeys.length,
			newContacts: contacts.length,
			conversionRate: conversion(contacts.length, journeys.length),
		},
		kiosks: rows,
		unattributedImpressions: journeys.filter(
			(j) => j.kioskId === null || !kioskNames.has(j.kioskId),
		).length,
		recent,
	};
}

/** Contatos cards "Conversão hoje" / "Recorrência hoje". */
export function engagementToday(
	journeys: JourneyFact[],
	today: string,
	storeId: string | null,
): EngagementToday {
	const own = journeys.filter(
		(j) =>
			localDate(j.requestedAt) === today &&
			(storeId === null || j.storeId === storeId),
	);
	const yes = own.filter((j) => j.choice === "yes").length;
	const registered = own.filter((j) => j.choice === "registered").length;
	return {
		interactions: own.length,
		yes,
		registered,
		conversionRate: ratio(yes, own.length),
		recurrenceRate: ratio(registered, own.length),
	};
}
