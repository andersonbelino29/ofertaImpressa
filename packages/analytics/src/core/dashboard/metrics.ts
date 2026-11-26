import { datesBetween, localDate } from "@offer-hub/kernel";
import { inPeriod, type Period } from "../period";
import type { JourneyFact, NewContactFact } from "../ports";
import type { DailyPoint, DashboardFilters, Variation } from "./dashboard";

/** `part ÷ total × 100`, 0 when there is no total. */
export function ratio(part: number, total: number): number {
	return total === 0 ? 0 : (part / total) * 100;
}

/** Change of `now` vs `before` (see {@link Variation}). */
export function variation(now: number, before: number): Variation {
	if (before === 0)
		return now > 0
			? { kind: "new", percent: null }
			: { kind: "none", percent: null };
	if (now === before) return { kind: "none", percent: null };
	const percent = ((now - before) / before) * 100;
	return { kind: percent > 0 ? "up" : "down", percent: Math.abs(percent) };
}

export const CURRENT: Variation = { kind: "current", percent: null };

/** Journeys of the period (Brasília days), store and origin filters applied. */
export function journeysOf(
	journeys: JourneyFact[],
	period: Period,
	filters: DashboardFilters,
): JourneyFact[] {
	return journeys.filter(
		(j) =>
			inPeriod(j.requestedAt, period) &&
			(filters.storeId === null || j.storeId === filters.storeId) &&
			(filters.origin === "all" || j.origin === filters.origin),
	);
}

/**
 * New contacts ("Novos cadastros") of the period. Origin `all`: contacts
 * created by a Totem or a simulation, **or** linked to a `yes` journey of the
 * period; a specific origin: only contacts linked to a `yes` journey of that
 * origin. Imports and manual contacts never count by themselves.
 *
 * `journeys` are the period's journeys with the filters already applied.
 */
export function countedContacts(
	contacts: NewContactFact[],
	journeys: JourneyFact[],
	period: Period,
	filters: DashboardFilters,
): NewContactFact[] {
	const linked = new Set(
		journeys
			.filter((j) => j.choice === "yes" && j.contactId !== null)
			.map((j) => j.contactId),
	);
	return contacts.filter(
		(c) =>
			inPeriod(c.createdAt, period) &&
			(filters.storeId === null || c.storeId === filters.storeId) &&
			(linked.has(c.id) ||
				(filters.origin === "all" &&
					(c.source === "kiosk" || c.source === "simulation"))),
	);
}

export function dailyPoints(
	period: Period,
	journeys: JourneyFact[],
	contacts: NewContactFact[],
): DailyPoint[] {
	const impressions = countBy(journeys, (j) => localDate(j.requestedAt));
	const created = countBy(contacts, (c) => localDate(c.createdAt));
	return datesBetween(period.from, period.to).map((day) => ({
		day,
		impressions: impressions.get(day) ?? 0,
		newContacts: created.get(day) ?? 0,
	}));
}

export function countBy<T>(rows: T[], key: (row: T) => string) {
	const counts = new Map<string, number>();
	for (const row of rows) {
		const k = key(row);
		counts.set(k, (counts.get(k) ?? 0) + 1);
	}
	return counts;
}
