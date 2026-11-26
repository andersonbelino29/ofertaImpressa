import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	dataEnvelope,
	inputErrorResponses,
	ok,
	problemResponses,
} from "@offer-hub/http";
import {
	journeyInputSchema,
	printStatusInputSchema,
	simulationJourneyInputSchema,
} from "@offer-hub/kiosks";
import type { KiosksModule } from "@offer-hub/kiosks/module";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import {
	STATION_CREDENTIAL_NOTE,
	stationAuthPlugin,
} from "../stations/station-auth";
import {
	stationSnapshotSchema,
	toSnapshotResponse,
} from "../stations/stations.schemas";
import {
	journeyIdParamsSchema,
	printStatusResultSchema,
	recordedJourneySchema,
	simulationPrintStatusInputSchema,
	simulationQuerySchema,
	toRecordedJourneyResponse,
} from "./journeys.schemas";
import { journeysTag } from "./journeys.tag";

const RECORD_NOTE =
	"Idempotent by the device-generated `id`: the answer is written once and a retry returns the stored answer and the receipt again. 400 `Confira nome, WhatsApp e consentimento.` for an incomplete `yes`; 409 `conflict` without offers today; 409 `offers_changed` when `fingerprint` differs from the current offers.";

const describeJourney = (journey: {
	journeyId: string;
	choice: string;
	newContact: boolean;
}) => ({
	journeyId: journey.journeyId,
	choice: journey.choice,
	newContact: journey.newContact,
});

/** The paired station records journeys and reports the printer's answer. */
export function stationJourneysRoutes(deps: { kiosks: KiosksModule }) {
	const { stations, journeys } = deps.kiosks;
	const docs = (summary: string, description: string) => ({
		tags: [journeysTag.name],
		summary,
		description: `${description} ${STATION_CREDENTIAL_NOTE}`,
		security: [],
	});

	return new Elysia({
		name: "station-journeys-routes",
		prefix: "/v1/station/journeys",
	})
		.use(stationAuthPlugin(stations))
		.post(
			"",
			async ({ station, body }) =>
				ok(
					toRecordedJourneyResponse(
						await trackOperation(
							"journey.record",
							{ journeyId: body.id, origin: "station" },
							() => journeys.record(station, body),
							describeJourney,
						),
					),
				),
			{
				station: true,
				body: journeyInputSchema,
				response: {
					200: dataEnvelope(recordedJourneySchema),
					...problemResponses(400, 401, 404, 409),
				},
				detail: docs("Record a journey (station)", RECORD_NOTE),
			},
		)
		.post(
			"/:id/print-status",
			async ({ station, params, body }) =>
				ok(
					await trackOperation(
						"journey.print_status",
						{ journeyId: params.id, printStatus: body.status },
						() => journeys.reportPrintStatus(station, params.id, body),
					),
				),
			{
				station: true,
				params: journeyIdParamsSchema,
				body: printStatusInputSchema,
				response: {
					200: dataEnvelope(printStatusResultSchema),
					...problemResponses(400, 401, 404),
				},
				detail: docs(
					"Report the print status (station)",
					"`submitted | failed | unknown`; once `submitted` it never goes back.",
				),
			},
		);
}

/** Admin simulation of the runtime (`kiosk:read`), recorded with origin `simulation`. */
export function simulationRoutes(deps: { auth: Auth; kiosks: KiosksModule }) {
	const { stations, journeys } = deps.kiosks;
	const docs = (summary: string, description: string) => ({
		tags: [journeysTag.name],
		summary,
		description,
		security: ANY_CREDENTIAL,
	});

	return new Elysia({
		name: "kiosk-simulation-routes",
		prefix: "/v1/kiosks/simulation",
	})
		.use(authPlugin(deps.auth))
		.get(
			"/snapshot",
			async ({ authContext, query }) => {
				const scope = await stations.simulationScope(
					authContext.organizationId,
					query.storeId,
					query.kioskId,
				);
				return ok(toSnapshotResponse(await stations.snapshot(scope)));
			},
			{
				auth: { permission: "kiosk:read" },
				query: simulationQuerySchema,
				response: {
					200: dataEnvelope(stationSnapshotSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Simulation snapshot",
					"Same shape as the station snapshot for an active store, optionally one of its kiosks (`kiosk: null` without device). No heartbeat.",
				),
			},
		)
		.post(
			"/journeys",
			async ({ authContext, body }) => {
				const scope = await stations.simulationScope(
					authContext.organizationId,
					body.storeId,
					body.kioskId,
				);
				return ok(
					toRecordedJourneyResponse(
						await trackOperation(
							"journey.record",
							{ journeyId: body.id, origin: "simulation" },
							() => journeys.record(scope, body),
							describeJourney,
						),
					),
				);
			},
			{
				auth: { permission: "kiosk:read" },
				body: simulationJourneyInputSchema,
				response: {
					200: dataEnvelope(recordedJourneySchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs(
					"Record a journey (simulation)",
					`Origin \`simulation\`; contacts are created with source \`simulation\`. "Totem não pertence à loja da simulação." on \`kioskId\`. ${RECORD_NOTE}`,
				),
			},
		)
		.post(
			"/journeys/:id/print-status",
			async ({ authContext, params, body }) => {
				const scope = await stations.simulationScope(
					authContext.organizationId,
					body.storeId,
					body.kioskId,
				);
				return ok(
					await trackOperation(
						"journey.print_status",
						{ journeyId: params.id, printStatus: body.status },
						() => journeys.reportPrintStatus(scope, params.id, body),
					),
				);
			},
			{
				auth: { permission: "kiosk:read" },
				params: journeyIdParamsSchema,
				body: simulationPrintStatusInputSchema,
				response: {
					200: dataEnvelope(printStatusResultSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Report the print status (simulation)",
					"Same rule as the station: once `submitted` it never goes back.",
				),
			},
		);
}
