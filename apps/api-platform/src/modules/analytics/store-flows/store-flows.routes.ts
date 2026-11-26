import { storeFlowInputSchema, storeFlowKeySchema } from "@offer-hub/analytics";
import type { AnalyticsModule } from "@offer-hub/analytics/module";
import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	dataEnvelope,
	inputErrorResponses,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import {
	storeFlowSchema,
	storeFlowValueSchema,
	toStoreFlowResponse,
	toStoreFlowValueResponse,
} from "./store-flows.schemas";
import { storeFlowsTag } from "./store-flows.tag";

const docs = (summary: string, description?: string) => ({
	tags: [storeFlowsTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

export function storeFlowsRoutes(deps: {
	auth: Auth;
	analytics: AnalyticsModule;
}) {
	const { storeFlows } = deps.analytics;

	return new Elysia({
		name: "store-flows-routes",
		prefix: "/v1/analytics/store-flows",
	})
		.use(authPlugin(deps.auth))
		.get(
			"",
			async ({ authContext, query }) =>
				ok(
					toStoreFlowValueResponse(
						await storeFlows.get(authContext.organizationId, query),
					),
				),
			{
				auth: { permission: "storeFlow:read" },
				query: storeFlowKeySchema,
				response: {
					200: dataEnvelope(storeFlowValueSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Get the flow of a store on a day",
					"`coupons` is null when the day was never informed (the dialog then shows the hint for a new value).",
				),
			},
		)
		.put(
			"",
			async ({ authContext, body }) =>
				ok(
					toStoreFlowResponse(
						await trackOperation(
							"store_flow.save",
							{ storeId: body.storeId, day: body.day },
							() =>
								storeFlows.save(
									authContext.organizationId,
									body,
									authContext.userId ?? null,
								),
						),
					),
				),
			{
				auth: { permission: "storeFlow:update" },
				body: storeFlowInputSchema,
				response: {
					200: dataEnvelope(storeFlowSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Save the flow of a store on a day",
					"Integer 0..2147483647. Saving again **replaces** the value of the day (never sums).",
				),
			},
		);
}
