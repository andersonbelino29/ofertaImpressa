/** Device identity kept in the browser of the Totem (never the admin session). */
export const STATION_STORAGE_KEY = "ofertahub_station_v3";

export type StationCredentials = {
	installationId: string;
	/** 64 lowercase hex chars; only its SHA-256 is stored by the API. */
	secret: string;
	kioskId?: string;
	kioskName?: string;
	storeName?: string;
	activatedAt?: string;
};

export function randomSecret(): string {
	const bytes = new Uint8Array(32);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function createCredentials(): StationCredentials {
	return { installationId: crypto.randomUUID(), secret: randomSecret() };
}

function isCredentials(value: unknown): value is StationCredentials {
	const v = value as StationCredentials | null;
	return (
		typeof v?.installationId === "string" &&
		typeof v.secret === "string" &&
		/^[a-f0-9]{64}$/.test(v.secret)
	);
}

export function readCredentials(
	storage: Storage | undefined = globalThis.localStorage,
): StationCredentials | null {
	try {
		const raw = storage?.getItem(STATION_STORAGE_KEY);
		if (!raw) return null;
		const parsed: unknown = JSON.parse(raw);
		return isCredentials(parsed) ? parsed : null;
	} catch {
		return null;
	}
}

export function writeCredentials(
	credentials: StationCredentials,
	storage: Storage | undefined = globalThis.localStorage,
): boolean {
	try {
		storage?.setItem(STATION_STORAGE_KEY, JSON.stringify(credentials));
		return Boolean(storage);
	} catch {
		return false;
	}
}

export function clearCredentials(
	storage: Storage | undefined = globalThis.localStorage,
): void {
	try {
		storage?.removeItem(STATION_STORAGE_KEY);
	} catch {
		// storage blocked: nothing to clear
	}
}
