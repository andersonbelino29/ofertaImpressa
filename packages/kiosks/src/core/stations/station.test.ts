import { describe, expect, it } from "bun:test";
import {
	generatePairingCode,
	type Installation,
	isPairingUsable,
	isSameDevice,
	isStationSecret,
	normalizeAppVersion,
	normalizePairingCode,
	type PairingCode,
	sha256Hex,
} from "./station";

describe("generatePairingCode", () => {
	it("is 32 uppercase hex chars", () => {
		expect(generatePairingCode()).toMatch(/^[0-9A-F]{32}$/);
	});
});

describe("normalizePairingCode", () => {
	it("uppercases and drops dashes and spaces", () => {
		expect(normalizePairingCode(" ab12-cd34 ef ")).toBe("AB12CD34EF");
	});
});

describe("isStationSecret", () => {
	it("needs 64 lowercase hex chars", () => {
		expect(isStationSecret("a".repeat(64))).toBe(true);
		expect(isStationSecret("A".repeat(64))).toBe(false);
		expect(isStationSecret("a".repeat(63))).toBe(false);
	});
});

describe("sha256Hex", () => {
	it("hashes as lowercase hex", async () => {
		expect(await sha256Hex("abc")).toBe(
			"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
		);
	});
});

const pairing = (expiresAt: string): PairingCode => ({
	kioskId: "k",
	organizationId: "o",
	codeHash: "h",
	expiresAt: new Date(expiresAt),
	usedAt: null,
	createdAt: new Date("2025-08-01T12:00:00Z"),
});

describe("isPairingUsable", () => {
	it("until the expiry instant (exclusive)", () => {
		const now = new Date("2025-08-01T12:10:00Z");
		expect(isPairingUsable(pairing("2025-08-01T12:10:01Z"), now)).toBe(true);
		expect(isPairingUsable(pairing("2025-08-01T12:10:00Z"), now)).toBe(false);
	});
});

describe("isSameDevice", () => {
	const installation: Installation = {
		kioskId: "k",
		organizationId: "o",
		installationId: "i-1",
		secretHash: "s-1",
		appVersion: null,
		activatedAt: new Date(),
		lastSeenAt: null,
	};

	it("needs the same installation id and secret", () => {
		expect(isSameDevice(installation, "i-1", "s-1")).toBe(true);
		expect(isSameDevice(installation, "i-2", "s-1")).toBe(false);
		expect(isSameDevice(installation, "i-1", "s-2")).toBe(false);
	});
});

describe("normalizeAppVersion", () => {
	it("trims to 40 chars and defaults to web", () => {
		expect(normalizeAppVersion(" 2.2.0 ")).toBe("2.2.0");
		expect(normalizeAppVersion("x".repeat(50))).toHaveLength(40);
		expect(normalizeAppVersion(undefined)).toBe("web");
		expect(normalizeAppVersion("  ")).toBe("web");
	});
});
