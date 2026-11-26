/** Business dates in OfertaHub follow Brasília time unless a store says otherwise. */
export const BRAZIL_TIMEZONE = "America/Sao_Paulo";

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string) {
	let formatter = formatters.get(timeZone);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat("en-CA", {
			timeZone,
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			hourCycle: "h23",
			weekday: "short",
		});
		formatters.set(timeZone, formatter);
	}
	return formatter;
}

function parts(instant: Date, timeZone: string) {
	const out: Record<string, string> = {};
	for (const part of formatterFor(timeZone).formatToParts(instant)) {
		out[part.type] = part.value;
	}
	return out;
}

/** Calendar date (`YYYY-MM-DD`) of an instant in a time zone. */
export function localDate(instant: Date, timeZone = BRAZIL_TIMEZONE): string {
	const p = parts(instant, timeZone);
	return `${p.year}-${p.month}-${p.day}`;
}

/** Hour of the day (0–23) of an instant in a time zone. */
export function localHour(instant: Date, timeZone = BRAZIL_TIMEZONE): number {
	return Number(parts(instant, timeZone).hour);
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Day of the week, Monday = 0 … Sunday = 6, of an instant in a time zone. */
export function localWeekday(
	instant: Date,
	timeZone = BRAZIL_TIMEZONE,
): number {
	return WEEKDAYS.indexOf(parts(instant, timeZone).weekday ?? "");
}

export function isIsoDate(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** `YYYY-MM-DD` plus `days` (negative goes back). */
export function addDays(date: string, days: number): string {
	const base = new Date(`${date}T00:00:00Z`);
	base.setUTCDate(base.getUTCDate() + days);
	return base.toISOString().slice(0, 10);
}

/** Inclusive number of days between two `YYYY-MM-DD` dates. */
export function daysBetween(from: string, to: string): number {
	const ms =
		new Date(`${to}T00:00:00Z`).getTime() -
		new Date(`${from}T00:00:00Z`).getTime();
	return Math.round(ms / 86_400_000) + 1;
}

/** Every date from `from` to `to`, inclusive. */
export function datesBetween(from: string, to: string): string[] {
	const total = daysBetween(from, to);
	return Array.from({ length: Math.max(total, 0) }, (_, i) => addDays(from, i));
}
