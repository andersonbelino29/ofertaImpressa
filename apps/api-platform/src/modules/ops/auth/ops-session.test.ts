import { describe, expect, it } from "bun:test";
import {
	bearerToken,
	issueOpsToken,
	readOpsToken,
	safeEqual,
	verifyOpsLogin,
} from "./ops-session";

const credentials = {
	email: "ops@ofertahub.com",
	password: "super-secret-ops",
	sessionSecret: "a".repeat(32),
};

describe("ops-session", () => {
	it("accepts only the configured e-mail and password", () => {
		expect(
			verifyOpsLogin(credentials, "OPS@ofertahub.com", "super-secret-ops"),
		).toBe(true);
		expect(verifyOpsLogin(credentials, "ops@ofertahub.com", "wrong")).toBe(
			false,
		);
		expect(verifyOpsLogin({ ...credentials, email: "" }, "a", "b")).toBe(false);
	});

	it("issues a token that reads back until it expires", () => {
		const now = Date.parse("2026-12-01T12:00:00.000Z");
		const token = issueOpsToken(credentials, "ops@ofertahub.com", now);
		expect(readOpsToken(credentials, token, now + 1_000)).toMatchObject({
			email: "ops@ofertahub.com",
		});
		expect(
			readOpsToken(credentials, token, now + 13 * 60 * 60 * 1000),
		).toBeNull();
		expect(readOpsToken(credentials, `${token}x`, now)).toBeNull();
		expect(readOpsToken(credentials, undefined, now)).toBeNull();
	});

	it("parses Bearer and compares safely", () => {
		expect(bearerToken("Bearer abc")).toBe("abc");
		expect(bearerToken("Basic x")).toBeUndefined();
		expect(safeEqual("aa", "aa")).toBe(true);
		expect(safeEqual("aa", "ab")).toBe(false);
		expect(safeEqual("a", "aa")).toBe(false);
	});
});
