import { describe, expect, it } from "vitest";
import {
	changePasswordSchema,
	describeUserAgent,
	formatDateTime,
	profileSchema,
} from "./profile";

const t = (key: string) => key;

describe("profile", () => {
	it("validates the display name", () => {
		expect(
			profileSchema(t).safeParse({ name: " " }).error?.issues[0]?.message,
		).toBe("nameRequired");
		expect(
			profileSchema(t).safeParse({ name: "x".repeat(81) }).error?.issues[0]
				?.message,
		).toBe("nameMax");
		expect(profileSchema(t).safeParse({ name: "Ana" }).success).toBe(true);
	});

	it("validates the password change", () => {
		const schema = changePasswordSchema(t);
		const base = {
			currentPassword: "old",
			password: "Mercado@2026",
			confirmPassword: "Mercado@2026",
			revokeOtherSessions: true,
		};
		expect(schema.safeParse(base).success).toBe(true);
		expect(
			schema.safeParse({ ...base, currentPassword: "" }).error?.issues[0]
				?.message,
		).toBe("passwordRequired");
		expect(
			schema.safeParse({ ...base, confirmPassword: "x" }).error?.issues[0]
				?.message,
		).toBe("confirmMismatch");
	});

	it("names browsers and systems", () => {
		expect(
			describeUserAgent("Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537"),
		).toBe("Chrome · Windows");
		expect(
			describeUserAgent(
				"Mozilla/5.0 (Macintosh; Mac OS X) Version/17 Safari/605",
			),
		).toBe("Safari · macOS");
		expect(
			describeUserAgent("Mozilla/5.0 (Linux; Android 14) Chrome/120 Edg/120"),
		).toBe("Edge · Android");
		expect(describeUserAgent("Mozilla/5.0 (iPhone) OPR/1")).toBe("Opera · iOS");
		expect(describeUserAgent("Mozilla/5.0 (X11; Linux) Firefox/120")).toBe(
			"Firefox · Linux",
		);
		expect(describeUserAgent("curl/8")).toBeNull();
		expect(describeUserAgent(null)).toBeNull();
	});

	it("formats date and time in Brasília", () => {
		expect(formatDateTime("2026-11-10T15:30:00.000Z")).toBe(
			"10/11/2026, 12:30",
		);
	});
});
