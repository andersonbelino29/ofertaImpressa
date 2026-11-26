import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	authErrorResponses,
	created,
	csvResponse,
	dataEnvelope,
	inputErrorResponses,
	list,
	listEnvelope,
	noContent,
	ok,
	problemResponses,
} from "@offer-hub/http";
import {
	openingHoursInputSchema,
	type StoreView,
	storeInputSchema,
	storePatchSchema,
	storeStatusInputSchema,
} from "@offer-hub/store-network";
import type { StoreNetworkModule } from "@offer-hub/store-network/module";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import { idParamsSchema, statusSummarySchema } from "../shared.schemas";
import {
	STORE_CSV_HEADER,
	storeExportQuerySchema,
	storeFilterOf,
	storeListQuerySchema,
	storeSchema,
	storeSort,
	toStoreCsvRow,
	toStoreResponse,
} from "./stores.schemas";
import { storesTag } from "./stores.tag";

const docs = (summary: string, description?: string) => ({
	tags: [storesTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

const describeStore = (store: StoreView) => ({
	storeId: store.id,
	storeStatus: store.status,
});

export function storesRoutes(deps: {
	auth: Auth;
	storeNetwork: StoreNetworkModule;
}) {
	const { stores } = deps.storeNetwork;

	return new Elysia({ name: "stores-routes", prefix: "/v1/stores" })
		.use(authPlugin(deps.auth))
		.get(
			"",
			async ({ authContext, query }) => {
				const page = await stores.list(
					authContext.organizationId,
					storeFilterOf(query),
					storeSort.parse(query.sort),
					{ limit: query.limit, cursor: query.cursor },
				);
				return list({
					items: page.items.map(toStoreResponse),
					page: {
						limit: query.limit,
						nextCursor: page.nextCursor,
						hasMore: page.nextCursor !== null,
					},
				});
			},
			{
				auth: { permission: "store:read" },
				query: storeListQuerySchema,
				response: { 200: listEnvelope(storeSchema), ...inputErrorResponses },
				detail: docs("List stores", "Filters take comma-separated values."),
			},
		)
		.get(
			"/summary",
			async ({ authContext }) =>
				ok(await stores.summary(authContext.organizationId)),
			{
				auth: { permission: "store:read" },
				response: {
					200: dataEnvelope(statusSummarySchema),
					...authErrorResponses,
				},
				detail: docs("Store totals", "Active, inactive and total."),
			},
		)
		.get(
			"/export.csv",
			({ authContext, query }) => {
				const rows = stores.exportRows(
					authContext.organizationId,
					storeFilterOf(query),
					storeSort.parse(query.sort),
				);
				return csvResponse(
					"lojas.csv",
					STORE_CSV_HEADER,
					(async function* () {
						for await (const store of rows) yield toStoreCsvRow(store);
					})(),
				);
			},
			{
				auth: { permission: "store:read" },
				query: storeExportQuerySchema,
				response: inputErrorResponses,
				detail: {
					...docs(
						"Export stores (CSV)",
						"Same filters and sort as the list, every page. UTF-8 with BOM, `;` separator.",
					),
					responses: {
						200: {
							description: "CSV file",
							content: { "text/csv": { schema: { type: "string" } } },
						},
					},
				},
			},
		)
		.get(
			"/:id",
			async ({ authContext, params }) =>
				ok(
					toStoreResponse(
						await stores.get(authContext.organizationId, params.id),
					),
				),
			{
				auth: { permission: "store:read" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(storeSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Get a store"),
			},
		)
		.post(
			"",
			async ({ authContext, body }) =>
				created(
					toStoreResponse(
						await trackOperation(
							"store.create",
							{},
							() => stores.create(authContext.organizationId, body),
							describeStore,
						),
					),
				),
			{
				auth: { permission: "store:create" },
				body: storeInputSchema,
				response: {
					201: dataEnvelope(storeSchema),
					...inputErrorResponses,
					...problemResponses(409),
				},
				detail: docs(
					"Create a store",
					"The company must be active. The slug comes from the name. Optional CNPJ is unique in the organization (409 on `cnpj`).",
				),
			},
		)
		.patch(
			"/:id",
			async ({ authContext, params, body }) =>
				ok(
					toStoreResponse(
						await trackOperation(
							"store.update",
							{ storeId: params.id },
							() => stores.update(authContext.organizationId, params.id, body),
							describeStore,
						),
					),
				),
			{
				auth: { permission: "store:update" },
				params: idParamsSchema,
				body: storePatchSchema,
				response: {
					200: dataEnvelope(storeSchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs("Update a store"),
			},
		)
		.put(
			"/:id/opening-hours",
			async ({ authContext, params, body }) =>
				ok(
					toStoreResponse(
						await trackOperation(
							"store.set_opening_hours",
							{ storeId: params.id },
							() =>
								stores.setOpeningHours(
									authContext.organizationId,
									params.id,
									body,
								),
							describeStore,
						),
					),
				),
			{
				auth: { permission: "store:update" },
				params: idParamsSchema,
				body: openingHoursInputSchema,
				response: {
					200: dataEnvelope(storeSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Replace the opening hours",
					"7 days, Monday = 0. Each open day needs `from` < `to`. Reference only: it does not block the Totem.",
				),
			},
		)
		.post(
			"/:id/status",
			async ({ authContext, params, body }) =>
				ok(
					toStoreResponse(
						await trackOperation(
							"store.change_status",
							{ storeId: params.id, toStatus: body.status },
							() =>
								stores.changeStatus(
									authContext.organizationId,
									params.id,
									body,
								),
							describeStore,
						),
					),
				),
			{
				auth: { permission: "store:update" },
				params: idParamsSchema,
				body: storeStatusInputSchema,
				response: {
					200: dataEnvelope(storeSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Activate or inactivate a store"),
			},
		)
		.delete(
			"/:id",
			async ({ authContext, params }) => {
				await trackOperation("store.delete", { storeId: params.id }, () =>
					stores.delete(authContext.organizationId, params.id),
				);
				return noContent();
			},
			{
				auth: { permission: "store:delete" },
				params: idParamsSchema,
				response: { ...inputErrorResponses, ...problemResponses(404, 409) },
				detail: {
					...docs(
						"Delete a store",
						"Only a store without Totens, promotions or contacts; otherwise 409 `conflict` with a `fix` (inactivate it).",
					),
					responses: { 204: { description: "Deleted" } },
				},
			},
		);
}
