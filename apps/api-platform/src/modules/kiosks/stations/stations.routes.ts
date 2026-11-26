import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	dataEnvelope,
	inputErrorResponses,
	noContent,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { stationActivationInputSchema } from "@offer-hub/kiosks";
import type { KiosksModule } from "@offer-hub/kiosks/module";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import { idParamsSchema } from "../kiosks/kiosks.schemas";
import { STATION_CREDENTIAL_NOTE, stationAuthPlugin } from "./station-auth";
import {
	installationSchema,
	pairingCodeSchema,
	snapshotQuerySchema,
	stationActivationSchema,
	stationSnapshotSchema,
	toInstallationResponse,
	toSnapshotResponse,
} from "./stations.schemas";
import { stationsTag } from "./stations.tag";

const docs = (summary: string, description?: string) => ({
	tags: [stationsTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

const publicDocs = (summary: string, description: string) => ({
	tags: [stationsTag.name],
	summary,
	description,
	security: [],
});

/** Admin side of the device: pairing code, installation info, release. */
export function stationAdminRoutes(deps: { auth: Auth; kiosks: KiosksModule }) {
	const { stations } = deps.kiosks;

	return new Elysia({
		name: "kiosk-station-admin-routes",
		prefix: "/v1/kiosks",
	})
		.use(authPlugin(deps.auth))
		.post(
			"/:id/pairing-code",
			async ({ authContext, params }) => {
				const result = await trackOperation(
					"kiosk.pairing_code.create",
					{ kioskId: params.id },
					() =>
						stations.createPairingCode(authContext.organizationId, params.id),
				);
				return ok({
					code: result.code,
					expiresAt: result.expiresAt.toISOString(),
				});
			},
			{
				auth: { permission: "kiosk:update" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(pairingCodeSchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs(
					"Generate an installation code",
					"Only for an active kiosk of an active store (409 otherwise). Valid for 10 minutes; regenerating replaces the previous code. Only its SHA-256 is stored.",
				),
			},
		)
		.get(
			"/:id/installation",
			async ({ authContext, params }) =>
				ok(
					toInstallationResponse(
						await stations.installation(authContext.organizationId, params.id),
					),
				),
			{
				auth: { permission: "kiosk:read" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(installationSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Linked device", "`null` when no device is linked."),
			},
		)
		.delete(
			"/:id/installation",
			async ({ authContext, params }) => {
				await trackOperation(
					"kiosk.installation.release",
					{ kioskId: params.id },
					() => stations.release(authContext.organizationId, params.id),
				);
				return noContent();
			},
			{
				auth: { permission: "kiosk:update" },
				params: idParamsSchema,
				response: { ...inputErrorResponses, ...problemResponses(404) },
				detail: {
					...docs(
						"Release the device (troca de equipamento)",
						"Deletes the installation and the pairing code; the old device gets 401 on its next call.",
					),
					responses: { 204: { description: "Released" } },
				},
			},
		);
}

/** Device side: public activation and the authenticated snapshot. */
export function stationRuntimeRoutes(deps: { kiosks: KiosksModule }) {
	const { stations } = deps.kiosks;

	return new Elysia({
		name: "kiosk-station-runtime-routes",
		prefix: "/v1/station",
	})
		.use(stationAuthPlugin(stations))
		.post(
			"/activate",
			async ({ body }) =>
				ok(
					await trackOperation(
						"kiosk.installation.activate",
						{},
						() => stations.activate(body),
						(result) => ({ kioskId: result.kioskId }),
					),
				),
			{
				body: stationActivationInputSchema,
				response: {
					200: dataEnvelope(stationActivationSchema),
					...problemResponses(400, 409),
				},
				detail: publicDocs(
					"Activate this device",
					"Public: the device sends the installation code plus its own `installationId` (uuid) and `secret` (64 hex). The same device re-activating is idempotent; another device is 409.",
				),
			},
		)
		.get(
			"/snapshot",
			async ({ station, query }) => {
				await stations.heartbeat(station, query.version);
				return ok(toSnapshotResponse(await stations.snapshot(station)));
			},
			{
				station: true,
				query: snapshotQuerySchema,
				response: {
					200: dataEnvelope(stationSnapshotSchema),
					...problemResponses(400, 401),
				},
				detail: publicDocs(
					"Station snapshot (heartbeat)",
					`Kiosk, store, resolved layout and today's offers (store-local date). Every call updates \`lastSeenAt\`. ${STATION_CREDENTIAL_NOTE}`,
				),
			},
		);
}
