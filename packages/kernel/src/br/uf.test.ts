import { describe, expect, it } from "bun:test";
import { isUf, UFS } from "./uf";

describe("UFS", () => {
	it("lists the 27 federative units in order", () => {
		expect(UFS).toHaveLength(27);
		expect([...UFS].sort()).toEqual([...UFS]);
	});
});

describe("isUf", () => {
	it("accepts known UFs (upper case only)", () => {
		expect(isUf("SC")).toBe(true);
		expect(isUf("sc")).toBe(false);
		expect(isUf("XX")).toBe(false);
	});
});
