import { describe, expect, it } from "vitest";
import {
	formatDateTime,
	formatInches,
	formatTime,
	kioskActions,
	percent,
	simulationHref,
} from "./format";

describe("formatDateTime", () => {
	it("formats in Brasília time; null without a valid date", () => {
		expect(formatDateTime("2026-11-10T15:05:00.000Z")).toBe(
			"10/11/2026, 12:05",
		);
		expect(formatDateTime(null)).toBeNull();
		expect(formatDateTime("nope")).toBeNull();
	});
});

describe("formatTime", () => {
	it("is HH:MM:SS in Brasília time", () => {
		expect(formatTime("2026-11-10T15:05:09.000Z")).toBe("12:05:09");
	});
});

describe("formatInches and percent", () => {
	it("uses the Brazilian decimal comma", () => {
		expect(formatInches(15.6)).toBe('15,6"');
		expect(formatInches(21)).toBe('21"');
	});

	it("rounds the share and is 0 without total", () => {
		expect(percent(1, 3)).toBe(33);
		expect(percent(2, 0)).toBe(0);
	});
});

describe("simulationHref", () => {
	it("points the simulation at the store and, optionally, the kiosk", () => {
		expect(simulationHref("s-1")).toBe("/kiosks/simulate?store=s-1");
		expect(simulationHref("s-1", "k-1")).toBe(
			"/kiosks/simulate?store=s-1&kiosk=k-1",
		);
	});
});

describe("kioskActions", () => {
	it("by status", () => {
		expect(kioskActions({ status: "pending_activation" })).toEqual({
			canActivate: true,
			canInactivate: false,
			canReactivate: false,
			canDelete: true,
			canInstall: false,
		});
		expect(kioskActions({ status: "active" })).toMatchObject({
			canInactivate: true,
			canInstall: true,
			canDelete: false,
		});
		expect(kioskActions({ status: "inactive" })).toMatchObject({
			canReactivate: true,
		});
	});
});
