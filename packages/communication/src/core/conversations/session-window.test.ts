import { describe, expect, it } from "bun:test";
import { isWithinSession, SESSION_WINDOW_MS } from "./session-window";

const now = new Date("2026-11-10T12:00:00.000Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

describe("24h session window", () => {
	it("is open for a customer who wrote less than 24h ago", () => {
		expect(isWithinSession(ago(1000), now)).toBe(true);
		expect(isWithinSession(ago(SESSION_WINDOW_MS - 1), now)).toBe(true);
	});

	it("is closed after 24h or when the customer never wrote", () => {
		expect(isWithinSession(ago(SESSION_WINDOW_MS), now)).toBe(false);
		expect(isWithinSession(null, now)).toBe(false);
	});
});
