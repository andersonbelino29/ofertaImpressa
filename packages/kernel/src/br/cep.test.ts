import { describe, expect, it } from "bun:test";
import { normalizeZipCode } from "./cep";

describe("normalizeZipCode", () => {
	it("removes the mask", () => {
		expect(normalizeZipCode("01310-100")).toBe("01310100");
		expect(normalizeZipCode("01.310-100")).toBe("01310100");
		expect(normalizeZipCode("01310100")).toBe("01310100");
	});

	it("rejects anything that isn't 8 digits", () => {
		expect(normalizeZipCode("0131010")).toBeNull();
		expect(normalizeZipCode("abcdefgh")).toBeNull();
	});
});
