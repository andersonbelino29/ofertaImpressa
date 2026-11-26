import { describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import {
	brasiliaToday,
	dayEnd,
	dayStart,
	inPeriod,
	lastDays,
	PERIOD_ERROR,
	resolvePeriod,
} from "./period";

function periodError(from: string, to: string) {
	try {
		resolvePeriod({ from, to });
	} catch (error) {
		return error as DomainError;
	}
	throw new Error("expected a period error");
}

describe("resolvePeriod", () => {
	it.each([
		["one day", "2026-11-10", "2026-11-10", 1, "2026-11-09", "2026-11-09"],
		["7 days", "2026-11-04", "2026-11-10", 7, "2026-10-28", "2026-11-03"],
		[
			"across a year",
			"2025-12-30",
			"2026-01-02",
			4,
			"2025-12-26",
			"2025-12-29",
		],
		["366 days", "2025-11-10", "2026-11-10", 366, "2024-11-09", "2025-11-09"],
	])(
		"%s → previous period of the same length",
		(_, from, to, days, pFrom, pTo) => {
			expect(resolvePeriod({ from, to })).toEqual({
				from,
				to,
				days,
				previous: { from: pFrom, to: pTo },
			});
		},
	);

	it.each([
		["367 days", "2025-11-09", "2026-11-10", "to"],
		["end before start", "2026-11-10", "2026-11-09", "to"],
		["invalid start", "2026-02-30", "2026-03-01", "from"],
		["invalid end", "2026-03-01", "nope", "to"],
	])("rejects %s with the screen message", (_, from, to, path) => {
		const error = periodError(from, to);
		expect(error).toBeInstanceOf(DomainError);
		expect(error.code).toBe("invalid_input");
		expect(error.message).toBe(PERIOD_ERROR);
		expect(error.errors).toEqual([
			{ path, message: PERIOD_ERROR, code: "invalid_period" },
		]);
	});
});

describe("Brasília days", () => {
	it("starts at 03:00 UTC and ends at 02:59:59.999 UTC of the next day", () => {
		expect(dayStart("2026-11-10").toISOString()).toBe(
			"2026-11-10T03:00:00.000Z",
		);
		expect(dayEnd("2026-11-10").toISOString()).toBe("2026-11-11T02:59:59.999Z");
	});

	it("today is the Brasília date (01:00 UTC is still yesterday)", () => {
		expect(brasiliaToday(new Date("2026-11-11T01:00:00Z"))).toBe("2026-11-10");
	});

	it("last N days include today", () => {
		expect(lastDays("2026-11-10", 7)).toEqual({
			from: "2026-11-04",
			to: "2026-11-10",
		});
	});

	it("inPeriod uses the Brasília calendar day", () => {
		const period = { from: "2026-11-10", to: "2026-11-10" };
		expect(inPeriod(new Date("2026-11-10T03:00:00Z"), period)).toBe(true);
		expect(inPeriod(new Date("2026-11-10T02:59:59Z"), period)).toBe(false);
		expect(inPeriod(new Date("2026-11-11T02:59:59Z"), period)).toBe(true);
	});
});
