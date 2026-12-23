import { describe, expect, it } from "vitest";
import {
	formatOpsPlan,
	formatOpsStatus,
	formatTrialEndsAt,
	parseExtendTrialDays,
} from "./ops-org";

describe("formatOpsPlan", () => {
	it("labels known plans in Portuguese", () => {
		expect(formatOpsPlan("monthly")).toBe("Mensal");
		expect(formatOpsPlan("trial")).toBe("Teste grátis");
	});

	it("shows em dash when plan is missing", () => {
		expect(formatOpsPlan(null)).toBe("—");
	});
});

describe("formatOpsStatus", () => {
	it("labels known statuses in Portuguese", () => {
		expect(formatOpsStatus("trialing")).toBe("Em teste");
		expect(formatOpsStatus("active")).toBe("Ativa");
	});

	it("shows em dash when status is missing", () => {
		expect(formatOpsStatus(undefined)).toBe("—");
	});
});

describe("formatTrialEndsAt", () => {
	it("formats an ISO date in pt-BR", () => {
		expect(formatTrialEndsAt("2026-06-15T12:00:00.000Z")).toMatch(
			/\d{2}\/\d{2}\/2026/,
		);
	});

	it("returns em dash when null", () => {
		expect(formatTrialEndsAt(null)).toBe("—");
	});
});

describe("parseExtendTrialDays", () => {
	it("uses the fallback for empty input", () => {
		expect(parseExtendTrialDays("", 30)).toBe(30);
		expect(parseExtendTrialDays("   ", 14)).toBe(14);
	});

	it("parses a positive integer and caps at 3650", () => {
		expect(parseExtendTrialDays("7")).toBe(7);
		expect(parseExtendTrialDays("99999")).toBe(3650);
	});

	it("falls back when the value is not a number", () => {
		expect(parseExtendTrialDays("abc", 30)).toBe(30);
	});
});
