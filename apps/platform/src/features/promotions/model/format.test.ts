import { describe, expect, it } from "vitest";
import {
	centsToMask,
	formatBrl,
	formatDate,
	formatDateTime,
	formatVigencia,
	maskBrl,
	maskToCents,
	todayInBrazil,
} from "./format";

describe("money", () => {
	it("formats cents as BRL", () => {
		expect(formatBrl(3999)).toBe("R$ 39,99");
		expect(formatBrl(123456)).toBe("R$ 1.234,56");
	});

	it.each([
		["3999", "39,99", 3999],
		["R$ 39,9", "3,99", 399],
		["39990", "399,90", 39990],
		["123456", "1.234,56", 123456],
		["abc", "", 0],
		["", "", 0],
	])("masks %p as %p", (typed, masked, cents) => {
		expect(maskBrl(typed)).toBe(masked);
		expect(maskToCents(masked)).toBe(cents);
	});

	it("shows an empty field for zero", () => {
		expect(centsToMask(0)).toBe("");
		expect(centsToMask(5)).toBe("0,05");
	});
});

describe("dates", () => {
	it("formats YYYY-MM-DD as dd/mm/aaaa", () => {
		expect(formatDate("2026-09-06")).toBe("06/09/2026");
		expect(formatDate("")).toBe("");
		expect(formatDate(null)).toBe("");
		expect(formatDate("nope")).toBe("nope");
		expect(formatVigencia("2026-09-16", "2026-09-18")).toBe(
			"16/09/2026 até 18/09/2026",
		);
	});

	it("formats instants in Brasília", () => {
		expect(formatDateTime("2026-09-15T13:05:09.000Z")).toBe(
			"15/09/2026 10:05:09",
		);
	});

	it("knows today in Brasília", () => {
		expect(todayInBrazil(new Date("2026-09-16T02:00:00Z"))).toBe("2026-09-15");
		expect(todayInBrazil()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	});
});
