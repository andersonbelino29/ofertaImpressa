import { describe, expect, it } from "bun:test";
import {
	addDays,
	datesBetween,
	daysBetween,
	isIsoDate,
	localDate,
	localHour,
	localWeekday,
} from "./local-date";

describe("localDate", () => {
	it("uses Brasília time by default (late UTC evening is still the same day)", () => {
		expect(localDate(new Date("2026-10-28T02:30:00Z"))).toBe("2026-10-27");
		expect(localDate(new Date("2026-10-28T03:30:00Z"))).toBe("2026-10-28");
	});

	it("accepts another time zone", () => {
		expect(localDate(new Date("2026-10-28T02:30:00Z"), "UTC")).toBe(
			"2026-10-28",
		);
	});
});

describe("localHour and localWeekday", () => {
	it("returns the Brasília hour", () => {
		expect(localHour(new Date("2026-10-27T12:15:00Z"))).toBe(9);
		expect(localHour(new Date("2026-10-27T03:00:00Z"))).toBe(0);
	});

	it("counts Monday as 0 and Sunday as 6", () => {
		expect(localWeekday(new Date("2026-10-26T15:00:00Z"))).toBe(0);
		expect(localWeekday(new Date("2026-11-01T15:00:00Z"))).toBe(6);
	});
});

describe("calendar helpers", () => {
	it("validates ISO dates", () => {
		expect(isIsoDate("2026-02-28")).toBe(true);
		expect(isIsoDate("2026-02-30")).toBe(false);
		expect(isIsoDate("28/02/2026")).toBe(false);
	});

	it("adds days across months", () => {
		expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
		expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
	});

	it("counts inclusive days and lists them", () => {
		expect(daysBetween("2026-10-21", "2026-10-27")).toBe(7);
		expect(datesBetween("2026-10-30", "2026-11-01")).toEqual([
			"2026-10-30",
			"2026-10-31",
			"2026-11-01",
		]);
		expect(datesBetween("2026-11-02", "2026-11-01")).toEqual([]);
	});
});
