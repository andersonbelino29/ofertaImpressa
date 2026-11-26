import { describe, expect, it } from "bun:test";
import { formatCnpj, normalizeCnpj } from "./cnpj";

describe("normalizeCnpj", () => {
	it.each([
		["11222333000181", "11222333000181"],
		["11.222.333/0001-81", "11222333000181"],
		[" 11 222 333 0001 81 ", "11222333000181"],
		["45.997.418/0001-53", "45997418000153"],
		["04.252.011/0001-10", "04252011000110"],
		["12.ABC.345/01DE-35", "12ABC34501DE35"],
		["12abc34501de35", "12ABC34501DE35"],
	])("accepts %s", (raw, digits) => {
		expect(normalizeCnpj(raw)).toBe(digits);
	});

	it.each([
		["wrong first check digit", "11222333000191"],
		["wrong second check digit", "11222333000182"],
		["13 digits", "1122233300018"],
		["15 digits", "112223330001811"],
		["letters in the check digits", "12ABC34501DE3A"],
		["wrong alphanumeric check digit", "12ABC34501DE36"],
		["symbols", "12ABC34501D#35"],
		["empty", ""],
	])("rejects %s", (_case, raw) => {
		expect(normalizeCnpj(raw)).toBeNull();
	});

	it.each(Array.from({ length: 10 }, (_, d) => String(d).repeat(14)))(
		"rejects repeated digits %s",
		(raw) => {
			expect(normalizeCnpj(raw)).toBeNull();
		},
	);

	it("accepts leading zeros (00.000.000/0001-91)", () => {
		expect(normalizeCnpj("00.000.000/0001-91")).toBe("00000000000191");
	});

	it("uses 0 as check digit when the remainder is below 2", () => {
		// 34.028.316/0001-03: the first check digit is 0.
		expect(normalizeCnpj("34.028.316/0001-03")).toBe("34028316000103");
	});
});

describe("formatCnpj", () => {
	it("applies the mask to numeric and alphanumeric CNPJs", () => {
		expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
		expect(formatCnpj("12ABC34501DE35")).toBe("12.ABC.345/01DE-35");
	});
});
