import {
	addDays,
	DomainError,
	daysBetween,
	isIsoDate,
	localDate,
} from "@offer-hub/kernel";

/** Longest period the indicators accept, in days (inclusive). */
export const MAX_PERIOD_DAYS = 366;

export const PERIOD_ERROR = "Selecione um intervalo válido de até 366 dias.";

/** Inclusive range of Brasília calendar dates (`YYYY-MM-DD`). */
export type Period = { from: string; to: string };

export type ResolvedPeriod = Period & {
	days: number;
	/** Same length, immediately before `from`. */
	previous: Period;
};

/**
 * Brasília has no daylight saving time since 2019: a calendar day there is
 * always [00:00, 24:00) at UTC−03:00.
 */
const BRASILIA_OFFSET = "-03:00";

/** First instant of a Brasília calendar day. */
export function dayStart(day: string): Date {
	return new Date(`${day}T00:00:00.000${BRASILIA_OFFSET}`);
}

/** Last instant (ms) of a Brasília calendar day. */
export function dayEnd(day: string): Date {
	return new Date(`${day}T23:59:59.999${BRASILIA_OFFSET}`);
}

/** Today in Brasília. */
export function brasiliaToday(now: Date): string {
	return localDate(now);
}

/** Default period of the screens: the last 7 days, today included. */
export function lastDays(today: string, days: number): Period {
	return { from: addDays(today, -(days - 1)), to: today };
}

function periodError(path: "from" | "to") {
	return new DomainError("invalid_input", PERIOD_ERROR, {
		errors: [{ path, message: PERIOD_ERROR, code: "invalid_period" }],
		fix: "Escolha datas De e Até com no máximo 366 dias de diferença.",
	});
}

/**
 * Validates `from ≤ to`, both real dates and at most 366 days, and adds the
 * previous period of the same length.
 */
export function resolvePeriod(period: Period): ResolvedPeriod {
	if (!isIsoDate(period.from)) throw periodError("from");
	if (!isIsoDate(period.to)) throw periodError("to");
	const days = daysBetween(period.from, period.to);
	if (days < 1 || days > MAX_PERIOD_DAYS) throw periodError("to");
	return {
		from: period.from,
		to: period.to,
		days,
		previous: {
			from: addDays(period.from, -days),
			to: addDays(period.from, -1),
		},
	};
}

/** Whether an instant falls on a Brasília day inside the period. */
export function inPeriod(instant: Date, period: Period): boolean {
	const day = localDate(instant);
	return day >= period.from && day <= period.to;
}
