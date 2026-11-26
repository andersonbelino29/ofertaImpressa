import { randomHex } from "../kiosks/kiosk";

/** Validity of a pairing code. */
export const PAIRING_TTL_MS = 10 * 60 * 1000;
export const PAIRING_CODE_LENGTH = 32;

/** Temporary code the admin gives to a device (only its SHA-256 is stored). */
export type PairingCode = {
	kioskId: string;
	organizationId: string;
	codeHash: string;
	expiresAt: Date;
	usedAt: Date | null;
	createdAt: Date;
};

/** The physical device linked to a kiosk (one per kiosk). */
export type Installation = {
	kioskId: string;
	organizationId: string;
	installationId: string;
	secretHash: string;
	appVersion: string | null;
	activatedAt: Date;
	lastSeenAt: Date | null;
};

export type InstallationInfo = {
	activatedAt: Date;
	lastSeenAt: Date | null;
	appVersion: string | null;
};

/** 32 uppercase hex chars. */
export function generatePairingCode(): string {
	return randomHex(PAIRING_CODE_LENGTH / 2);
}

/** What the admin typed or pasted: uppercase, without dashes and spaces. */
export function normalizePairingCode(raw: string): string {
	return raw.replace(/[\s-]/g, "").toUpperCase();
}

export function isStationSecret(value: string): boolean {
	return /^[a-f0-9]{64}$/.test(value);
}

export async function sha256Hex(value: string): Promise<string> {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(value),
	);
	return Array.from(new Uint8Array(digest), (b) =>
		b.toString(16).padStart(2, "0"),
	).join("");
}

export function isPairingUsable(code: PairingCode, now: Date): boolean {
	return code.expiresAt.getTime() > now.getTime();
}

/** Same device re-activating: same installation id and same secret. */
export function isSameDevice(
	installation: Installation,
	installationId: string,
	secretHash: string,
): boolean {
	return (
		installation.installationId === installationId &&
		installation.secretHash === secretHash
	);
}

/** Keeps what the device reports as its version short (40 chars). */
export function normalizeAppVersion(raw: string | null | undefined): string {
	const value = (raw ?? "").trim().slice(0, 40);
	return value || "web";
}
