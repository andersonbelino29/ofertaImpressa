import { describe, expect, it } from "vitest";
import {
	addressLine,
	cityState,
	cnpjToApi,
	displayCnpj,
	displayPhone,
	displayZipCode,
	formatDate,
	initialsOf,
	isValidCnpj,
	isValidPhone,
	isValidZipCode,
	phoneToApi,
	textOrNull,
	typeCnpj,
	typePhone,
	typeZipCode,
	zipToApi,
} from "./br-format";

describe("input masks", () => {
	it("masks the CNPJ progressively (alphanumeric too)", () => {
		expect(typeCnpj("11")).toBe("11");
		expect(typeCnpj("11222")).toBe("11.222");
		expect(typeCnpj("11222333")).toBe("11.222.333");
		expect(typeCnpj("112223330001")).toBe("11.222.333/0001");
		expect(typeCnpj("11222333000181999")).toBe("11.222.333/0001-81");
		expect(typeCnpj("12abc34501de35")).toBe("12.ABC.345/01DE-35");
	});

	it("masks phones and CEP progressively", () => {
		expect(typePhone("")).toBe("");
		expect(typePhone("4")).toBe("(4");
		expect(typePhone("483")).toBe("(48) 3");
		expect(typePhone("4833334444")).toBe("(48) 3333-4444");
		expect(typePhone("48999991234")).toBe("(48) 99999-1234");
		expect(typeZipCode("8801")).toBe("8801");
		expect(typeZipCode("88010000")).toBe("88010-000");
	});
});

describe("display", () => {
	it("formats stored values or shows a dash", () => {
		expect(displayCnpj("11222333000181")).toBe("11.222.333/0001-81");
		expect(displayCnpj(null)).toBe("—");
		expect(displayPhone("48999991234")).toBe("(48) 99999-1234");
		expect(displayPhone(undefined)).toBe("—");
		expect(displayZipCode("88010000")).toBe("88010-000");
		expect(displayZipCode("")).toBe("—");
	});

	it("builds address lines, city/UF and initials", () => {
		expect(
			addressLine({ street: "Rua A", number: "10", neighborhood: "Centro" }),
		).toBe("Rua A, 10 · Centro");
		expect(addressLine({ street: null, number: null })).toBeNull();
		expect(cityState({ city: "Florianópolis", state: "SC" })).toBe(
			"Florianópolis / SC",
		);
		expect(cityState({})).toBeNull();
		expect(initialsOf("Mercado Centro Sul")).toBe("MS");
		expect(initialsOf("loja")).toBe("LO");
		expect(initialsOf("  ")).toBe("?");
	});

	it("formats dates in Brasília time", () => {
		expect(formatDate("2026-01-10T12:00:00.000Z")).toBe("10/01/2026");
		expect(formatDate(null)).toBe("—");
		expect(formatDate("nope")).toBe("—");
	});
});

describe("to the API", () => {
	it("normalizes or keeps raw digits for the server to reject", () => {
		expect(cnpjToApi("11.222.333/0001-81")).toBe("11222333000181");
		expect(cnpjToApi("11.222.333/0001-00")).toBe("11222333000100");
		expect(cnpjToApi("  ")).toBeNull();
		expect(phoneToApi("(48) 99999-1234")).toBe("48999991234");
		expect(phoneToApi("(00) 1")).toBe("001");
		expect(phoneToApi("")).toBeNull();
		expect(zipToApi("88010-000")).toBe("88010000");
		expect(zipToApi("880")).toBe("880");
		expect(zipToApi("")).toBeNull();
		expect(textOrNull("  a ")).toBe("a");
		expect(textOrNull("")).toBeNull();
		expect(textOrNull(null)).toBeNull();
	});

	it("validates CNPJ, phone and CEP", () => {
		expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
		expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
		expect(isValidPhone("(48) 3333-4444")).toBe(true);
		expect(isValidPhone("123")).toBe(false);
		expect(isValidZipCode("88010-000")).toBe(true);
		expect(isValidZipCode("8801")).toBe(false);
	});
});
