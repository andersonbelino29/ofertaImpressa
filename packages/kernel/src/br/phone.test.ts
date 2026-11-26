import { describe, expect, it } from "bun:test";
import { maskPhone, normalizeMobile, normalizePhone } from "./phone";

describe("normalizePhone", () => {
	it("keeps DDD + number, without mask", () => {
		expect(normalizePhone("(48) 99999-1234")).toBe("48999991234");
		expect(normalizePhone("(48) 3333-4444")).toBe("4833334444");
	});

	it("drops the country code and the trunk zero", () => {
		expect(normalizePhone("+55 48 99999-1234")).toBe("48999991234");
		expect(normalizePhone("048999991234")).toBe("48999991234");
	});

	it("rejects short numbers, invalid DDD and letters", () => {
		expect(normalizePhone("9999-1234")).toBeNull();
		expect(normalizePhone("(08) 99999-1234")).toBeNull();
		expect(normalizePhone("abc")).toBeNull();
		expect(normalizePhone("123456789012345")).toBeNull();
	});
});

describe("normalizeMobile", () => {
	it("accepts 11 digits with the 9 prefix", () => {
		expect(normalizeMobile("48 99999 1234")).toBe("48999991234");
	});

	it("rejects landlines and invalid numbers", () => {
		expect(normalizeMobile("(48) 3333-4444")).toBeNull();
		expect(normalizeMobile("(48) 83333-4444")).toBeNull();
		expect(normalizeMobile("x")).toBeNull();
	});
});

describe("maskPhone", () => {
	it("masks mobiles and landlines", () => {
		expect(maskPhone("48999991234")).toBe("(48) 99999-1234");
		expect(maskPhone("4833334444")).toBe("(48) 3333-4444");
	});

	it("returns other lengths as digits", () => {
		expect(maskPhone("12-34")).toBe("1234");
	});
});
