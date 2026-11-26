import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	dataEnvelope,
	inputErrorResponses,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { normalizeInputSchema } from "@offer-hub/promotions";
import type { PromotionsModule } from "@offer-hub/promotions/module";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import {
	importedReportSchema,
	normalizedItemsSchema,
	reportUploadSchema,
	spreadsheetUploadSchema,
	toImportedItem,
	toImportedPromotion,
	toUploadedFile,
} from "./imports.schemas";
import { promotionImportsTag } from "./imports.tag";

const docs = (summary: string, description?: string) => ({
	tags: [promotionImportsTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

const describeNormalized = (result: {
	items: unknown[];
	provider: string;
	warning: string | null;
}) => ({
	items: result.items.length,
	provider: result.provider,
	fallback: result.warning !== null,
});

export function promotionImportsRoutes(deps: {
	auth: Auth;
	promotions: PromotionsModule;
}) {
	const { imports, normalization } = deps.promotions;

	return new Elysia({
		name: "promotion-imports-routes",
		prefix: "/v1/promotions",
	})
		.use(authPlugin(deps.auth))
		.post(
			"/imports/spreadsheet",
			async ({ body }) => {
				const result = await trackOperation(
					"promotion.import_spreadsheet",
					{ fileSize: body.file.size },
					async () =>
						imports.importSpreadsheet(await toUploadedFile(body.file)),
					describeNormalized,
				);
				return ok({ ...result, items: result.items.map(toImportedItem) });
			},
			{
				auth: { permission: "promotion:create" },
				parse: "formdata",
				body: spreadsheetUploadSchema,
				response: {
					200: dataEnvelope(normalizedItemsSchema),
					...inputErrorResponses,
				},
				detail: docs(
					"Import a spreadsheet",
					"Multipart `file` (.xlsx, .xls or .csv, up to 5 MB; template columns `CODIGO | DESCRICAO | SETOR | PRECO | UNIDADE`). Returns the items to review, normalized by the AI or, without it, by the local normalizer (`warning`). Nothing is saved.",
				),
			},
		)
		.post(
			"/imports/erp-report",
			async ({ body }) => {
				const result = await trackOperation(
					"promotion.import_erp_report",
					{ fileSize: body.file.size },
					async () => imports.importErpReport(await toUploadedFile(body.file)),
					(r) => ({ promotions: r.promotions.length }),
				);
				return ok({ promotions: result.promotions.map(toImportedPromotion) });
			},
			{
				auth: { permission: "promotion:create" },
				parse: "formdata",
				body: reportUploadSchema,
				response: {
					200: dataEnvelope(importedReportSchema),
					...inputErrorResponses,
					...problemResponses(422, 429, 502, 503),
				},
				detail: docs(
					"Import an ERP report (PDF)",
					'Multipart `file` (PDF, up to 15 MB): the AI identifies one promotion per "PROMOÇÃO:" block. 422 when none is found ("Nenhuma promoção foi identificada no relatório."); AI failures keep their status (429/502/503) with an `ai_*` code and the message to show. Nothing is saved.',
				),
			},
		)
		.post(
			"/normalize",
			async ({ body }) =>
				ok(
					await trackOperation(
						"promotion.normalize",
						{ items: body.items.length },
						() => normalization.normalize(body),
						describeNormalized,
					),
				),
			{
				auth: { permission: "promotion:create" },
				body: normalizeInputSchema,
				response: {
					200: dataEnvelope(normalizedItemsSchema),
					...inputErrorResponses,
				},
				detail: docs(
					"Normalize product descriptions",
					"Descriptions and categories by the AI (local dictionary as fallback, with `warning`). Sku, original description, price and unit are always kept from the input.",
				),
			},
		);
}
