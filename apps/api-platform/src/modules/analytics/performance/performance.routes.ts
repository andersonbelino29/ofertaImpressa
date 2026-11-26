import {
	engagementTodayQuerySchema,
	indicatorsQuerySchema,
} from "@offer-hub/analytics";
import type { AnalyticsModule } from "@offer-hub/analytics/module";
import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	dataEnvelope,
	inputErrorResponses,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { Elysia } from "elysia";
import {
	engagementTodaySchema,
	kiosksPerformanceSchema,
	storesPerformanceSchema,
	toKiosksPerformanceResponse,
	toStoresPerformanceResponse,
} from "./performance.schemas";
import { performanceTag } from "./performance.tag";

const docs = (summary: string, description?: string) => ({
	tags: [performanceTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

const PERIOD_DOC =
	"Period `from`..`to` (Brasília dates, default the last 30 days, at most 366 days).";

export function performanceRoutes(deps: {
	auth: Auth;
	analytics: AnalyticsModule;
}) {
	const { performance } = deps.analytics;

	return new Elysia({ name: "performance-routes", prefix: "/v1/analytics" })
		.use(authPlugin(deps.auth))
		.get(
			"/stores-performance",
			async ({ authContext, query }) =>
				ok(
					toStoresPerformanceResponse(
						await performance.stores(authContext.organizationId, query),
					),
				),
			{
				auth: { permission: "report:read" },
				query: indicatorsQuerySchema,
				response: {
					200: dataEnvelope(storesPerformanceSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Performance by store (Lojas)",
					`Impressions, new contacts, conversion, active kiosks, share and daily evolution. ${PERIOD_DOC}`,
				),
			},
		)
		.get(
			"/kiosks-performance",
			async ({ authContext, query }) =>
				ok(
					toKiosksPerformanceResponse(
						await performance.kiosks(authContext.organizationId, query),
					),
				),
			{
				auth: { permission: "report:read" },
				query: indicatorsQuerySchema,
				response: {
					200: dataEnvelope(kiosksPerformanceSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Performance by kiosk (Totens)",
					`Impressions, new contacts and last communication per kiosk, prints without an identified kiosk and the last 5 activities. ${PERIOD_DOC}`,
				),
			},
		)
		.get(
			"/engagement-today",
			async ({ authContext, query }) =>
				ok(
					await performance.engagementToday(authContext.organizationId, query),
				),
			{
				auth: { permission: "report:read" },
				query: engagementTodayQuerySchema,
				response: {
					200: dataEnvelope(engagementTodaySchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Today's engagement (Contatos)",
					"Journeys of today in Brasília (every origin): interactions, `yes`, `registered`, conversion (yes ÷ interactions) and recurrence (registered ÷ interactions).",
				),
			},
		);
}
