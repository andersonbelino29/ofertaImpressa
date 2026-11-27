import { describe, expect, it } from "bun:test";
import {
	corsOriginList,
	parseCorsOrigins,
	primaryCorsOrigin,
} from "./cors-origins";

describe("parseCorsOrigins", () => {
	it("keeps a single origin as a string", () => {
		expect(parseCorsOrigins("https://hml.example")).toBe("https://hml.example");
	});

	it("splits a comma-separated list", () => {
		expect(
			parseCorsOrigins(
				"https://hml.example, https://localhost, capacitor://localhost",
			),
		).toEqual([
			"https://hml.example",
			"https://localhost",
			"capacitor://localhost",
		]);
	});

	it("drops blanks", () => {
		expect(parseCorsOrigins("https://a,,  ,https://b")).toEqual([
			"https://a",
			"https://b",
		]);
	});
});

describe("corsOriginList / primaryCorsOrigin", () => {
	it("always returns an array and the first as primary", () => {
		expect(corsOriginList("https://a,https://b")).toEqual([
			"https://a",
			"https://b",
		]);
		expect(primaryCorsOrigin("https://a,https://b")).toBe("https://a");
		expect(primaryCorsOrigin("https://only")).toBe("https://only");
	});
});
