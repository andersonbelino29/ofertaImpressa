import { describe, expect, it } from "bun:test";
import { parsePriceCents } from "./price";

describe("parsePriceCents", () => {
	it.each<[unknown, number]>([
		["R$ 1.234,56", 123_456],
		["R$39,99", 3999],
		["5,99", 599],
		["79.9", 7990],
		["4.49", 449],
		["1.234", 123_400],
		["12", 1200],
		[" 2,5 ", 250],
		[9.99, 999],
		[0.1 + 0.2, 30],
		[-3, 0],
		[Number.NaN, 0],
		["abc", 0],
		["", 0],
		[null, 0],
		[undefined, 0],
		["1,2,3", 0],
	])("%p → %p", (value, cents) => {
		expect(parsePriceCents(value)).toBe(cents);
	});
});
