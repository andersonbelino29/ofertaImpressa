import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	dataEnvelope,
	inputErrorResponses,
	ok,
	problemResponses,
	toProblem,
} from "@offer-hub/http";
import {
	type ErpImportProgress,
	type ErpImportResult,
	erpConnectionSaveSchema,
	erpConnectionTestSchema,
	erpImportSchema,
} from "@offer-hub/promotions";
import type { PromotionsModule } from "@offer-hub/promotions/module";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import {
	erpConnectionResponseSchema,
	erpConnectionSchema,
	erpImportResultSchema,
	erpTestResultSchema,
	toErpConnection,
	toErpImportResult,
} from "./erp.schemas";
import { promotionErpTag } from "./erp.tag";

const docs = (summary: string, description?: string) => ({
	tags: [promotionErpTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

const ERP_FAILURES =
	"ERP failures keep their status with an `erp_*` code and the message to show: 422 `erp_unauthorized` (user or password), 502 `erp_unavailable` / `erp_rejected` / `erp_invalid_response`, 504 `erp_timeout`.";

export function promotionErpRoutes(deps: {
	auth: Auth;
	promotions: PromotionsModule;
}) {
	const { erp } = deps.promotions;

	return new Elysia({ name: "promotion-erp-routes", prefix: "/v1/promotions" })
		.use(authPlugin(deps.auth))
		.get(
			"/erp/connection",
			async ({ authContext }) => {
				const view = await erp.getConnection(authContext.organizationId);
				return ok(view ? toErpConnection(view) : null);
			},
			{
				auth: { permission: "integration:read" },
				response: {
					200: dataEnvelope(erpConnectionResponseSchema),
					...inputErrorResponses,
				},
				detail: docs(
					"Read the ERP connection",
					"Owners and admins. The password is never returned (`hasPassword`).",
				),
			},
		)
		.put(
			"/erp/connection",
			async ({ authContext, body }) =>
				ok(
					toErpConnection(
						await trackOperation(
							"promotion.erp_connection_save",
							{ stores: body.storeCodes?.length ?? 0 },
							() => erp.saveConnection(authContext.organizationId, body),
						),
					),
				),
			{
				auth: { permission: "integration:update" },
				body: erpConnectionSaveSchema,
				response: {
					200: dataEnvelope(erpConnectionSchema),
					...inputErrorResponses,
				},
				detail: docs(
					"Save the ERP connection",
					"Creates or replaces it. Empty `password` keeps the saved one (required the first time); it is stored encrypted. Each store gets its Sysmo company code.",
				),
			},
		)
		.post(
			"/erp/connection/test",
			async ({ authContext, body }) =>
				ok(
					await trackOperation("promotion.erp_connection_test", {}, () =>
						erp.testConnection(authContext.organizationId, body),
					),
				),
			{
				auth: { permission: "integration:update" },
				body: erpConnectionTestSchema,
				response: {
					200: dataEnvelope(erpTestResultSchema),
					...inputErrorResponses,
					...problemResponses(422, 502, 504),
				},
				detail: docs(
					"Test the ERP connection",
					`Calls the ERP with the credentials of the form (empty \`password\` = the saved one). Nothing is saved. ${ERP_FAILURES}`,
				),
			},
		)
		.post(
			"/imports/sysmo",
			async ({ authContext, body }) => {
				const result = await trackOperation(
					"promotion.import_sysmo",
					{ from: body.from, to: body.to },
					() => erp.importPromotions(authContext.organizationId, body),
					(r) => ({
						promotions: r.promotions.length,
						products: r.products.total,
						missing: r.products.missing,
					}),
				);
				return ok(toErpImportResult(result));
			},
			{
				auth: { permission: "promotion:create" },
				body: erpImportSchema,
				response: {
					200: dataEnvelope(erpImportResultSchema),
					...inputErrorResponses,
					...problemResponses(409, 422, 502, 504),
				},
				detail: docs(
					"Import promotions from Sysmo",
					`Promotions whose vigência touches \`from\`–\`to\` (up to 31 days), in the linked stores, with product descriptions (kept 7 days). Stores with the same prices share one entry. 409 \`erp_not_configured\` / \`erp_disabled\` / \`erp_no_stores\`. ${ERP_FAILURES} Nothing is saved.`,
				),
			},
		)
		.post(
			"/imports/sysmo/progress",
			({ authContext, body }) =>
				sysmoProgressResponse(authContext.organizationId, body, erp),
			{
				auth: { permission: "promotion:create" },
				body: erpImportSchema,
				detail: docs(
					"Import promotions from Sysmo, reporting each step",
					'Newline-delimited JSON. Each line is `{type:"progress",progress}` (a page of promotions, then each product), then `{type:"done",data}` with the same body as the import, or `{type:"error",status,code,title,fix}` when the ERP fails. Nothing is saved.',
				),
			},
		);
}

type ErpImporter = {
	importPromotions: (
		organizationId: string,
		raw: unknown,
		onProgress?: (event: ErpImportProgress) => void,
	) => Promise<ErpImportResult>;
};

/** Live steps of the Sysmo import, one JSON object per line. */
function sysmoProgressResponse(
	organizationId: string,
	body: unknown,
	erp: ErpImporter,
) {
	const encoder = new TextEncoder();
	const stream = new ReadableStream({
		async start(controller) {
			const send = (value: unknown) => {
				controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
			};
			try {
				const result = await erp.importPromotions(
					organizationId,
					body,
					(progress) => send({ type: "progress", progress }),
				);
				send({ type: "done", data: toErpImportResult(result) });
			} catch (error) {
				const { problem } = toProblem(error);
				send({
					type: "error",
					status: problem.status,
					code: problem.code,
					title: problem.title,
					fix: problem.fix,
				});
			} finally {
				controller.close();
			}
		},
	});
	return new Response(stream, {
		headers: {
			"content-type": "application/x-ndjson; charset=utf-8",
			"cache-control": "no-cache, no-transform",
			"x-accel-buffering": "no",
		},
	});
}
