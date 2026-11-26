import type { OpeningHour } from "./types";

/** Monday first, as the API (`weekday` 0 = Monday). */
export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

export const DEFAULT_FROM = "08:00";
export const DEFAULT_TO = "20:00";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const isTime = (value: string) => TIME.test(value);

/** The 7 days, filling the missing ones (closed, 08:00–20:00) and sorting them. */
export function weekOf(hours: readonly OpeningHour[] | null | undefined) {
	return WEEKDAYS.map((weekday) => {
		const found = hours?.find((h) => h.weekday === weekday);
		return found
			? { weekday, open: found.open, from: found.from, to: found.to }
			: { weekday, open: false, from: DEFAULT_FROM, to: DEFAULT_TO };
	});
}

/** New store: Monday to Saturday open 08:00–20:00, Sunday closed. */
export function defaultWeek(): OpeningHour[] {
	return WEEKDAYS.map((weekday) => ({
		weekday,
		open: weekday < 6,
		from: DEFAULT_FROM,
		to: DEFAULT_TO,
	}));
}

/** An open day needs valid times with opening before closing. */
export function isValidDay(day: OpeningHour): boolean {
	if (!day.open) return true;
	return isTime(day.from) && isTime(day.to) && day.from < day.to;
}

/** `08:00–20:00` or `null` when closed. */
export function dayRange(day: OpeningHour): string | null {
	return day.open ? `${day.from}–${day.to}` : null;
}
