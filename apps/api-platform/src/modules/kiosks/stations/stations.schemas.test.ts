import { describe, expect, it } from "bun:test";
import { DEFAULT_LAYOUT } from "@offer-hub/kiosks";
import { toInstallationResponse, toSnapshotResponse } from "./stations.schemas";

describe("stations HTTP schemas", () => {
	it("maps the installation (or null)", () => {
		const at = new Date("2025-08-01T12:00:00.000Z");
		expect(toInstallationResponse(null)).toBeNull();
		expect(
			toInstallationResponse({
				activatedAt: at,
				lastSeenAt: null,
				appVersion: "web",
			}),
		).toEqual({
			activatedAt: "2025-08-01T12:00:00.000Z",
			lastSeenAt: null,
			appVersion: "web",
		});
		expect(
			toInstallationResponse({
				activatedAt: at,
				lastSeenAt: at,
				appVersion: null,
			})?.lastSeenAt,
		).toBe("2025-08-01T12:00:00.000Z");
	});

	it("maps the snapshot", () => {
		const snapshot = toSnapshotResponse({
			kiosk: null,
			store: {
				id: "s",
				name: "Loja",
				logoUrl: null,
				primaryColor: "#078738",
				secondaryColor: "#0bb34b",
			},
			layout: { ...DEFAULT_LAYOUT, source: "default" },
			offers: { promotions: 0, items: 0, categories: [], fingerprint: "f" },
			serverTime: new Date("2025-08-01T12:00:00.000Z"),
		});
		expect(snapshot.serverTime).toBe("2025-08-01T12:00:00.000Z");
		expect(snapshot.layout.source).toBe("default");
	});
});
