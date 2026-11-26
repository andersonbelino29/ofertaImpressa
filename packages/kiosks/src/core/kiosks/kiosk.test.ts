import { describe, expect, it } from "bun:test";
import {
	canChangeKioskStatus,
	canDeleteKiosk,
	generateKioskCode,
	KIOSK_STATUSES,
	kioskNotFound,
	randomHex,
} from "./kiosk";

describe("generateKioskCode", () => {
	it("is 10 uppercase hex chars", () => {
		for (let i = 0; i < 50; i++)
			expect(generateKioskCode()).toMatch(/^[0-9A-F]{10}$/);
	});

	it("varies between calls", () => {
		const codes = new Set(Array.from({ length: 20 }, generateKioskCode));
		expect(codes.size).toBeGreaterThan(15);
	});
});

describe("randomHex", () => {
	it("returns two uppercase hex chars per byte", () => {
		expect(randomHex(16)).toMatch(/^[0-9A-F]{32}$/);
	});
});

describe("canChangeKioskStatus", () => {
	it.each([
		["active", "inactive", true],
		["inactive", "active", true],
		["active", "active", false],
		["inactive", "inactive", false],
		["pending_activation", "active", false],
		["pending_activation", "inactive", false],
		["active", "pending_activation", false],
	] as const)("%s → %s is %p", (from, to, expected) => {
		expect(canChangeKioskStatus(from, to)).toBe(expected);
	});
});

describe("canDeleteKiosk", () => {
	it("only while waiting for activation", () => {
		expect(KIOSK_STATUSES.filter(canDeleteKiosk)).toEqual([
			"pending_activation",
		]);
	});
});

describe("kioskNotFound", () => {
	it("is a Portuguese not_found with the id", () => {
		const error = kioskNotFound("k1");
		expect(error).toMatchObject({
			code: "not_found",
			status: 404,
			message: "Totem não encontrado.",
			details: { entity: "kiosk", id: "k1" },
		});
	});
});
