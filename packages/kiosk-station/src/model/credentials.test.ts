import { describe, expect, it, vi } from "vitest";
import {
	clearCredentials,
	createCredentials,
	randomSecret,
	readCredentials,
	STATION_STORAGE_KEY,
	writeCredentials,
} from "./credentials";

describe("station credentials", () => {
	it("creates a uuid and a 64-hex secret", () => {
		const credentials = createCredentials();
		expect(credentials.installationId).toMatch(/^[0-9a-f-]{36}$/);
		expect(credentials.secret).toMatch(/^[a-f0-9]{64}$/);
		expect(randomSecret()).not.toBe(randomSecret());
	});

	it("writes, reads and clears under ofertahub_station_v3", () => {
		localStorage.clear();
		const credentials = { ...createCredentials(), kioskName: "Totem" };
		expect(writeCredentials(credentials)).toBe(true);
		expect(
			JSON.parse(localStorage.getItem(STATION_STORAGE_KEY) ?? "{}").kioskName,
		).toBe("Totem");
		expect(readCredentials()).toEqual(credentials);
		clearCredentials();
		expect(readCredentials()).toBeNull();
	});

	it("ignores invalid content and blocked storage", () => {
		localStorage.setItem(STATION_STORAGE_KEY, "{oops");
		expect(readCredentials()).toBeNull();
		localStorage.setItem(
			STATION_STORAGE_KEY,
			JSON.stringify({ installationId: "x", secret: "y" }),
		);
		expect(readCredentials()).toBeNull();
		const blocked = {
			getItem: vi.fn(() => {
				throw new Error("blocked");
			}),
			setItem: vi.fn(() => {
				throw new Error("blocked");
			}),
			removeItem: vi.fn(() => {
				throw new Error("blocked");
			}),
		} as unknown as Storage;
		expect(readCredentials(blocked)).toBeNull();
		expect(writeCredentials(createCredentials(), blocked)).toBe(false);
		expect(() => clearCredentials(blocked)).not.toThrow();
	});
});
