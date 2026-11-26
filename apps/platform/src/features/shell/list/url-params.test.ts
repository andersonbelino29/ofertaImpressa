import { describe, expect, it } from "vitest";
import { parseAsCsv } from "./url-params";

describe("parseAsCsv", () => {
	it("reads comma-separated values, trimming and dropping empties", () => {
		expect(parseAsCsv.parse("active, inactive,,")).toEqual([
			"active",
			"inactive",
		]);
	});

	it("writes them back and compares lists in order", () => {
		expect(parseAsCsv.serialize(["a", "b"])).toBe("a,b");
		expect(parseAsCsv.eq?.(["a", "b"], ["a", "b"])).toBe(true);
		expect(parseAsCsv.eq?.(["a", "b"], ["b", "a"])).toBe(false);
		expect(parseAsCsv.eq?.(["a"], ["a", "b"])).toBe(false);
	});
});
