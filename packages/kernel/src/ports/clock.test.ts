import { describe, expect, it } from "bun:test";
import { systemClock } from "./clock";

describe("systemClock", () => {
	it("returns the current time", () => {
		expect(Math.abs(systemClock.now().getTime() - Date.now())).toBeLessThan(
			1000,
		);
	});
});
