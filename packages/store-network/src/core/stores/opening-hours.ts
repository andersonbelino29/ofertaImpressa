import type { FieldError } from "@offer-hub/kernel";

/** One day of the store's reference schedule. Monday = 0 … Sunday = 6. */
export type OpeningHoursDay = {
	weekday: number;
	open: boolean;
	/** `HH:MM` */
	from: string;
	/** `HH:MM` */
	to: string;
};

export const DEFAULT_OPENING_HOURS: OpeningHoursDay[] = [
	0, 1, 2, 3, 4, 5, 6,
].map((weekday) => ({ weekday, open: true, from: "08:00", to: "20:00" }));

export const OPENING_HOURS_MESSAGE =
	"Informe abertura anterior ao fechamento para cada dia aberto.";

/**
 * The 7 days in order (missing days are closed 08:00–20:00) and one error per
 * open day whose opening is not before its closing.
 */
export function normalizeOpeningHours(days: OpeningHoursDay[]): {
	hours: OpeningHoursDay[];
	errors: FieldError[];
} {
	const byDay = new Map(days.map((day) => [day.weekday, day]));
	const hours = [0, 1, 2, 3, 4, 5, 6].map(
		(weekday) =>
			byDay.get(weekday) ?? {
				weekday,
				open: false,
				from: "08:00",
				to: "20:00",
			},
	);
	const errors: FieldError[] = hours.flatMap((day) =>
		day.open && day.from >= day.to
			? [
					{
						path: `openingHours.${day.weekday}`,
						message: OPENING_HOURS_MESSAGE,
						code: "invalid_range",
					},
				]
			: [],
	);
	return { hours, errors };
}
