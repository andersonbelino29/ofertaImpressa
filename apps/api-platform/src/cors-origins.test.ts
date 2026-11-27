import { describe, expect, it } from "bun:test";
import { parseCorsOrigins } from "@offer-hub/http";

describe("parseCorsOrigins", () => {
	it("keeps a single origin as a string", () => {
		expect(parseCorsOrigins("http://localhost:3001")).toBe(
			"http://localhost:3001",
		);
	});

	it("splits a comma-separated list", () => {
		expect(
			parseCorsOrigins("http://localhost:3001, http://localhost:5173"),
		).toEqual(["http://localhost:3001", "http://localhost:5173"]);
	});

	it("drops blanks", () => {
		expect(parseCorsOrigins("http://localhost:3001,,")).toBe(
			"http://localhost:3001",
		);
	});
});
