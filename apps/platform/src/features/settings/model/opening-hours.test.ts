import { describe, expect, it } from "vitest";
import {
	invalidOpeningDays,
	normalizeOpeningHours,
	updateDay,
} from "./opening-hours";

describe("opening hours", () => {
	it("always has 7 days, defaults 08:00–20:00 open", () => {
		const days = normalizeOpeningHours([
			{ weekday: 6, open: false, from: "09:00", to: "13:00" },
			{ weekday: 0, open: true, from: "", to: "" },
		]);
		expect(days).toHaveLength(7);
		expect(days[0]).toEqual({
			weekday: 0,
			open: true,
			from: "08:00",
			to: "20:00",
		});
		expect(days[6]).toEqual({
			weekday: 6,
			open: false,
			from: "09:00",
			to: "13:00",
		});
		expect(normalizeOpeningHours(null).every((d) => d.open)).toBe(true);
	});

	it("flags open days whose opening is not before the closing", () => {
		let days = normalizeOpeningHours(undefined);
		expect(invalidOpeningDays(days)).toEqual([]);
		days = updateDay(days, 1, { from: "20:00", to: "08:00" });
		days = updateDay(days, 2, { from: "25:00" });
		days = updateDay(days, 3, { open: false, from: "22:00", to: "10:00" });
		expect(invalidOpeningDays(days)).toEqual([1, 2]);
		expect(days[3]?.open).toBe(false);
	});
});
