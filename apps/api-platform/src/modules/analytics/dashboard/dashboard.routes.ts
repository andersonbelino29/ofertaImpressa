import {
	DASHBOARD_CSV_HEADER,
	dashboardCsvFilename,
	dashboardCsvRows,
	indicatorsQuerySchema,
} from "@offer-hub/analytics";
import type { AnalyticsModule } from "@offer-hub/analytics/module";
import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	csvResponse,
	dataEnvelope,
	inputErrorResponses,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { Elysia } from "elysia";
import {
	dashboardOverviewSchema,
	toDashboardResponse,
} from "./dashboard.schemas";
import { dashboardTag } from "./dashboard.tag";

const docs = (summary: string, description?: string) => ({
	tags: [dashboardTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

const PERIOD_DOC =
	"Period `from`..`to` (Brasília dates, default the last 7 days, at most 366 days: 400 `Selecione um intervalo válido de até 366 dias.`), compared with the previous period of the same length.";

export function dashboardRoutes(deps: {
	auth: Auth;
	analytics: AnalyticsModule;
}) {
	const { dashboard } = deps.analytics;

	return new Elysia({
		name: "dashboard-routes",
		prefix: "/v1/analytics/dashboard",
	})
		.use(authPlugin(deps.auth))
		.get(
			"",
			async ({ authContext, query }) =>
				ok(
					toDashboardResponse(
						await dashboard.overview(authContext.organizationId, query),
					),
				),
			{
				auth: { permission: "report:read" },
				query: indicatorsQuerySchema,
				response: {
					200: dataEnvelope(dashboardOverviewSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Dashboard Executivo", PERIOD_DOC),
			},
		)
		.get(
			"/export.csv",
			async ({ authContext, query }) => {
				const overview = await dashboard.overview(
					authContext.organizationId,
					query,
				);
				return csvResponse(
					dashboardCsvFilename(overview.period),
					DASHBOARD_CSV_HEADER,
					dashboardCsvRows(overview),
				);
			},
			{
				auth: { permission: "report:read" },
				query: indicatorsQuerySchema,
				response: { ...inputErrorResponses, ...problemResponses(404) },
				detail: {
					...docs(
						"Export the comparison by store (CSV)",
						`\`Loja;Impressões;Novos cadastros;Ofertas vigentes\`, UTF-8 with BOM, \`;\` separator, file \`OfertaHub_<from>_<to>.csv\`. ${PERIOD_DOC}`,
					),
					responses: {
						200: {
							description: "CSV file",
							content: { "text/csv": { schema: { type: "string" } } },
						},
					},
				},
			},
		);
}
