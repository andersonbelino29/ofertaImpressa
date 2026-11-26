/** Longest range the indicators accept (inclusive days). */
export const MAX_PERIOD_DAYS = 366;

export const PERIOD_PRESETS = [
	"today",
	"yesterday",
	"7d",
	"30d",
	"custom",
] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

export const DEFAULT_PRESET: PeriodPreset = "7d";

export type DateRange = { from: string; to: string };

const BRASILIA = new Intl.DateTimeFormat("en-CA", {
	timeZone: "America/Sao_Paulo",
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});

/** Calendar date (`YYYY-MM-DD`) of `now` in Brasília. */
export function brasiliaToday(now: Date = new Date()): string {
	return BRASILIA.format(now);
}

export function isIsoDate(value: string | null | undefined): value is string {
	if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** `YYYY-MM-DD` plus `days` (negative goes back). */
export function addDays(date: string, days: number): string {
	const base = new Date(`${date}T00:00:00Z`);
	base.setUTCDate(base.getUTCDate() + days);
	return base.toISOString().slice(0, 10);
}

/** Inclusive number of days between two dates. */
export function daysBetween(from: string, to: string): number {
	const ms =
		new Date(`${to}T00:00:00Z`).getTime() -
		new Date(`${from}T00:00:00Z`).getTime();
	return Math.round(ms / 86_400_000) + 1;
}

/** Range of a preset (`custom` uses the given dates). */
export function rangeFor(
	preset: PeriodPreset,
	today: string,
	custom: Partial<DateRange> = {},
): DateRange {
	switch (preset) {
		case "today":
			return { from: today, to: today };
		case "yesterday": {
			const day = addDays(today, -1);
			return { from: day, to: day };
		}
		case "30d":
			return { from: addDays(today, -29), to: today };
		case "custom":
			return { from: custom.from ?? today, to: custom.to ?? today };
		default:
			return { from: addDays(today, -6), to: today };
	}
}

/** True when both dates exist, `from ≤ to` and the range has ≤ 366 days. */
export function isValidRange(range: Partial<DateRange>): range is DateRange {
	if (!isIsoDate(range.from) || !isIsoDate(range.to)) return false;
	const days = daysBetween(range.from, range.to);
	return days >= 1 && days <= MAX_PERIOD_DAYS;
}

/** Filters after saving the store flow of `day`: "Hoje" or that single day. */
export function periodForDay(
	day: string,
	today: string,
): { period: PeriodPreset; from: string | null; to: string | null } {
	return day === today
		? { period: "today", from: null, to: null }
		: { period: "custom", from: day, to: day };
}
