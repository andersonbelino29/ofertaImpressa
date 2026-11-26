/** One day of the store's reference schedule. Monday = 0 … Sunday = 6. */
export type OpeningHoursDay = {
	weekday: number;
	open: boolean;
	/** `HH:MM` */
	from: string;
	/** `HH:MM` */
	to: string;
};

export const WEEKDAY_KEYS = [
	"monday",
	"tuesday",
	"wednesday",
	"thursday",
	"friday",
	"saturday",
	"sunday",
] as const;

const DEFAULT_DAY = { open: true, from: "08:00", to: "20:00" };

/** Always 7 days in order; missing days get the default 08:00–20:00, open. */
export function normalizeOpeningHours(
	days: readonly Partial<OpeningHoursDay>[] | null | undefined,
): OpeningHoursDay[] {
	return WEEKDAY_KEYS.map((_, weekday) => {
		const saved = days?.find((day) => day.weekday === weekday);
		return {
			weekday,
			open: saved?.open ?? DEFAULT_DAY.open,
			from: saved?.from || DEFAULT_DAY.from,
			to: saved?.to || DEFAULT_DAY.to,
		};
	});
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Each open day needs opening before closing ("Informe abertura anterior…"). */
export function invalidOpeningDays(days: readonly OpeningHoursDay[]) {
	return days
		.filter(
			(day) =>
				day.open &&
				(!TIME.test(day.from) || !TIME.test(day.to) || day.from >= day.to),
		)
		.map((day) => day.weekday);
}

export function updateDay(
	days: readonly OpeningHoursDay[],
	weekday: number,
	patch: Partial<Omit<OpeningHoursDay, "weekday">>,
) {
	return days.map((day) =>
		day.weekday === weekday ? { ...day, ...patch } : day,
	);
}
