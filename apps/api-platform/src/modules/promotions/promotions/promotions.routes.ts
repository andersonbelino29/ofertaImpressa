import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	authErrorResponses,
	created,
	dataEnvelope,
	inputErrorResponses,
	list,
	listEnvelope,
	noContent,
	ok,
	problemResponses,
} from "@offer-hub/http";
import {
	type PromotionView,
	promotionEnableSchema,
	promotionPublishSchema,
	promotionUpdateSchema,
} from "@offer-hub/promotions";
import type { PromotionsModule } from "@offer-hub/promotions/module";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import {
	idParamsSchema,
	promotionFilterOf,
	promotionListItemSchema,
	promotionListQuerySchema,
	promotionSchema,
	promotionSort,
	promotionSummaryQuerySchema,
	promotionsSummarySchema,
	publishResultSchema,
	saveResultSchema,
	toPromotionListItemResponse,
	toPromotionResponse,
} from "./promotions.schemas";
import { promotionsTag } from "./promotions.tag";

const docs = (summary: string, description?: string) => ({
	tags: [promotionsTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

const describePromotion = (promotion: PromotionView) => ({
	promotionId: promotion.id,
	promotionStatus: promotion.status,
});

export function promotionsRoutes(deps: {
	auth: Auth;
	promotions: PromotionsModule;
}) {
	const { promotions } = deps.promotions;

	return new Elysia({ name: "promotions-routes", prefix: "/v1/promotions" })
		.use(authPlugin(deps.auth))
		.get(
			"",
			async ({ authContext, query }) => {
				const page = await promotions.list(
					authContext.organizationId,
					promotionFilterOf(query),
					promotionSort.parse(query.sort),
					{ limit: query.limit, cursor: query.cursor },
				);
				return list({
					items: page.items.map(toPromotionListItemResponse),
					page: {
						limit: query.limit,
						nextCursor: page.nextCursor,
						hasMore: page.nextCursor !== null,
					},
				});
			},
			{
				auth: { permission: "promotion:read" },
				query: promotionListQuerySchema,
				response: {
					200: listEnvelope(promotionListItemSchema),
					...inputErrorResponses,
				},
				detail: docs(
					"List promotions",
					"`tab=active|scheduled|inactive` is evaluated on today's Brasília date; `storeId` takes comma-separated ids.",
				),
			},
		)
		.get(
			"/summary",
			async ({ authContext, query }) =>
				ok(await promotions.summary(authContext.organizationId, query.storeId)),
			{
				auth: { permission: "promotion:read" },
				query: promotionSummaryQuerySchema,
				response: {
					200: dataEnvelope(promotionsSummarySchema),
					...inputErrorResponses,
				},
				detail: docs(
					"Promotion totals",
					"Promotions per tab and items of the active ones, today.",
				),
			},
		)
		.get(
			"/:id",
			async ({ authContext, params }) =>
				ok(
					toPromotionResponse(
						await promotions.get(authContext.organizationId, params.id),
					),
				),
			{
				auth: { permission: "promotion:read" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(promotionSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Get a promotion", "With its items and store."),
			},
		)
		.post(
			"",
			async ({ authContext, body }) => {
				const result = await trackOperation(
					"promotion.publish",
					{ stores: body.storeIds.length, items: body.items.length },
					() => promotions.publish(authContext.organizationId, body),
					(r) => ({ promotions: r.promotions.length }),
				);
				return created({
					promotions: result.promotions.map(toPromotionResponse),
					message: result.message,
				});
			},
			{
				auth: { permission: "promotion:create" },
				body: promotionPublishSchema,
				response: {
					201: dataEnvelope(publishResultSchema),
					...inputErrorResponses,
				},
				detail: docs(
					"Publish a promotion",
					'One promotion per selected store, same `groupId`, in one transaction. Inactive or unknown stores are 400 on `storeIds` ("Loja não encontrada ou inativa.").',
				),
			},
		)
		.patch(
			"/:id",
			async ({ authContext, params, body }) => {
				const result = await trackOperation(
					"promotion.update",
					{
						promotionId: params.id,
						replicas: body.replicateToStoreIds?.length ?? 0,
					},
					() => promotions.update(authContext.organizationId, params.id, body),
					(r) => ({ stores: r.stores }),
				);
				return ok({
					promotion: toPromotionResponse(result.promotion),
					stores: result.stores,
					message: result.message,
				});
			},
			{
				auth: { permission: "promotion:update" },
				params: idParamsSchema,
				body: promotionUpdateSchema,
				response: {
					200: dataEnvelope(saveResultSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Save and replicate a promotion",
					"Updates this promotion (items are replaced) and creates or updates the copy of its group in each store of `replicateToStoreIds`. The original stays in its store.",
				),
			},
		)
		.post(
			"/:id/disable",
			async ({ authContext, params }) =>
				ok(
					toPromotionResponse(
						await trackOperation(
							"promotion.disable",
							{ promotionId: params.id },
							() => promotions.disable(authContext.organizationId, params.id),
							describePromotion,
						),
					),
				),
			{
				auth: { permission: "promotion:update" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(promotionSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Inactivate a promotion",
					"Kept until deleted (Inativas tab).",
				),
			},
		)
		.post(
			"/:id/enable",
			async ({ authContext, params, body }) =>
				ok(
					toPromotionResponse(
						await trackOperation(
							"promotion.enable",
							{ promotionId: params.id },
							() =>
								promotions.enable(authContext.organizationId, params.id, body),
							describePromotion,
						),
					),
				),
			{
				auth: { permission: "promotion:update" },
				params: idParamsSchema,
				body: promotionEnableSchema,
				response: {
					200: dataEnvelope(promotionSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Reactivate a promotion",
					"Requires the new vigência (`startsOn` ≤ `endsOn`).",
				),
			},
		)
		.post(
			"/:id/approve",
			async ({ authContext, params }) => {
				const result = await trackOperation(
					"promotion.approve",
					{ promotionId: params.id },
					() => promotions.approve(authContext.organizationId, params.id),
					(r) => ({ promotions: r.promotions.length }),
				);
				return ok({
					promotions: result.promotions.map(toPromotionResponse),
					message: result.message,
				});
			},
			{
				auth: { permission: "promotion:update" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(publishResultSchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs(
					"Approve a pending Sysmo promotion",
					"Approves every copy of the group so the Totem can print it.",
				),
			},
		)
		.delete(
			"/:id",
			async ({ authContext, params }) => {
				await trackOperation(
					"promotion.delete",
					{ promotionId: params.id },
					() => promotions.delete(authContext.organizationId, params.id),
				);
				return noContent();
			},
			{
				auth: { permission: "promotion:delete" },
				params: idParamsSchema,
				response: { ...authErrorResponses, ...problemResponses(400, 404) },
				detail: {
					...docs("Delete a promotion", "Hard delete with its items."),
					responses: { 204: { description: "Deleted" } },
				},
			},
		);
}
