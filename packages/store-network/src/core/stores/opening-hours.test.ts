import { describe, expect, it } from "bun:test";
import { normalizeOpeningHours, OPENING_HOURS_MESSAGE } from "./opening-hours";

describe("normalizeOpeningHours", () => {
	it("orders the 7 days and fills the missing ones as closed", () => {
		const { hours, errors } = normalizeOpeningHours([
			{ weekday: 6, open: false, from: "08:00", to: "12:00" },
			{ weekday: 0, open: true, from: "07:00", to: "21:00" },
		]);
		expect(errors).toEqual([]);
		expect(hours.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
		expect(hours[1]).toEqual({
			weekday: 1,
			open: false,
			from: "08:00",
			to: "20:00",
		});
	});

	it("refuses an open day whose opening is not before the closing", () => {
		const { errors } = normalizeOpeningHours([
			{ weekday: 2, open: true, from: "20:00", to: "08:00" },
			{ weekday: 3, open: false, from: "20:00", to: "08:00" },
		]);
		expect(errors).toEqual([
			{
				path: "openingHours.2",
				message: OPENING_HOURS_MESSAGE,
				code: "invalid_range",
			},
		]);
	});
});
