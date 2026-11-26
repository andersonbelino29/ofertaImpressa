import {
	type InstallationInfo,
	KIOSK_ORIENTATIONS,
	type StationSnapshot,
} from "@offer-hub/kiosks";
import { z } from "zod";
import {
	resolvedLayoutSchema,
	toResolvedLayoutResponse,
} from "../layouts/layouts.schemas";

export const pairingCodeSchema = z
	.object({
		code: z.string().describe("32 uppercase hex chars; shown once"),
		expiresAt: z.iso.datetime(),
	})
	.meta({ id: "KioskPairingCode" });

export const installationSchema = z
	.object({
		activatedAt: z.iso.datetime(),
		lastSeenAt: z.iso.datetime().nullable(),
		appVersion: z.string().nullable(),
	})
	.nullable()
	.meta({ id: "KioskInstallation" });

export const stationActivationSchema = z
	.object({
		kioskId: z.uuid(),
		kioskName: z.string(),
		storeName: z.string(),
	})
	.meta({ id: "StationActivation" });

export const snapshotQuerySchema = z.object({
	version: z.string().max(80).optional().describe("App version (heartbeat)"),
});

export const stationSnapshotSchema = z
	.object({
		kiosk: z
			.object({
				id: z.uuid(),
				name: z.string(),
				code: z.string().nullable(),
				paperWidth: z.union([z.literal(58), z.literal(80)]),
				orientation: z.enum(KIOSK_ORIENTATIONS),
			})
			.nullable()
			.describe("null in a simulation without device"),
		store: z.object({
			id: z.uuid(),
			name: z.string(),
			logoUrl: z.string().nullable(),
			primaryColor: z.string(),
			secondaryColor: z.string(),
		}),
		layout: resolvedLayoutSchema,
		offers: z.object({
			promotions: z.number().int(),
			items: z.number().int().describe("Items that will be printed"),
			categories: z.array(
				z.object({ name: z.string(), items: z.number().int() }),
			),
			fingerprint: z
				.string()
				.describe("Send it back with the journey to detect updated offers"),
		}),
		serverTime: z.iso.datetime(),
	})
	.meta({ id: "StationSnapshot" });

export function toInstallationResponse(
	installation: InstallationInfo | null,
): z.infer<typeof installationSchema> {
	if (!installation) return null;
	return {
		activatedAt: installation.activatedAt.toISOString(),
		lastSeenAt: installation.lastSeenAt?.toISOString() ?? null,
		appVersion: installation.appVersion,
	};
}

export function toSnapshotResponse(
	snapshot: StationSnapshot,
): z.infer<typeof stationSnapshotSchema> {
	return {
		kiosk: snapshot.kiosk,
		store: snapshot.store,
		layout: toResolvedLayoutResponse(snapshot.layout),
		offers: snapshot.offers,
		serverTime: snapshot.serverTime.toISOString(),
	};
}
