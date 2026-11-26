import { describe, expect, it } from "bun:test";
import { fingerprintOf } from "./fingerprint";

describe("fingerprintOf", () => {
	it("is stable and changes with the text", () => {
		expect(fingerprintOf("abc")).toBe(fingerprintOf("abc"));
		expect(fingerprintOf("abc")).not.toBe(fingerprintOf("abd"));
		expect(fingerprintOf("")).toMatch(/^[0-9a-f]{14}$/);
	});
});
