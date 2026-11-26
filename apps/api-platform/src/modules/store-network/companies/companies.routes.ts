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
	type CompanyView,
	companyInputSchema,
	companyPatchSchema,
	companyStatusInputSchema,
} from "@offer-hub/store-network";
import type { StoreNetworkModule } from "@offer-hub/store-network/module";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import { idParamsSchema, statusSummarySchema } from "../shared.schemas";
import {
	companyFilterOf,
	companyListQuerySchema,
	companySchema,
	companySort,
	toCompanyResponse,
} from "./companies.schemas";
import { companiesTag } from "./companies.tag";

const docs = (summary: string, description?: string) => ({
	tags: [companiesTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

const describeCompany = (company: CompanyView) => ({
	companyId: company.id,
	companyStatus: company.status,
});

export function companiesRoutes(deps: {
	auth: Auth;
	storeNetwork: StoreNetworkModule;
}) {
	const { companies } = deps.storeNetwork;

	return new Elysia({ name: "companies-routes", prefix: "/v1/companies" })
		.use(authPlugin(deps.auth))
		.get(
			"",
			async ({ authContext, query }) => {
				const page = await companies.list(
					authContext.organizationId,
					companyFilterOf(query),
					companySort.parse(query.sort),
					{ limit: query.limit, cursor: query.cursor },
				);
				return list({
					items: page.items.map(toCompanyResponse),
					page: {
						limit: query.limit,
						nextCursor: page.nextCursor,
						hasMore: page.nextCursor !== null,
					},
				});
			},
			{
				auth: { permission: "company:read" },
				query: companyListQuerySchema,
				response: { 200: listEnvelope(companySchema), ...inputErrorResponses },
				detail: docs("List companies", "With the number of stores of each."),
			},
		)
		.get(
			"/summary",
			async ({ authContext }) =>
				ok(await companies.summary(authContext.organizationId)),
			{
				auth: { permission: "company:read" },
				response: {
					200: dataEnvelope(statusSummarySchema),
					...authErrorResponses,
				},
				detail: docs("Company totals"),
			},
		)
		.get(
			"/:id",
			async ({ authContext, params }) =>
				ok(
					toCompanyResponse(
						await companies.get(authContext.organizationId, params.id),
					),
				),
			{
				auth: { permission: "company:read" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(companySchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Get a company"),
			},
		)
		.post(
			"",
			async ({ authContext, body }) =>
				created(
					toCompanyResponse(
						await trackOperation(
							"company.create",
							{},
							() => companies.create(authContext.organizationId, body),
							describeCompany,
						),
					),
				),
			{
				auth: { permission: "company:create" },
				body: companyInputSchema,
				response: {
					201: dataEnvelope(companySchema),
					...inputErrorResponses,
					...problemResponses(409),
				},
				detail: docs(
					"Create a company",
					"CNPJ, e-mail and WhatsApp are required; the CNPJ is unique in the organization (409 on `cnpj`).",
				),
			},
		)
		.patch(
			"/:id",
			async ({ authContext, params, body }) =>
				ok(
					toCompanyResponse(
						await trackOperation(
							"company.update",
							{ companyId: params.id },
							() =>
								companies.update(authContext.organizationId, params.id, body),
							describeCompany,
						),
					),
				),
			{
				auth: { permission: "company:update" },
				params: idParamsSchema,
				body: companyPatchSchema,
				response: {
					200: dataEnvelope(companySchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs("Update a company"),
			},
		)
		.post(
			"/:id/status",
			async ({ authContext, params, body }) =>
				ok(
					toCompanyResponse(
						await trackOperation(
							"company.change_status",
							{ companyId: params.id, toStatus: body.status },
							() =>
								companies.changeStatus(
									authContext.organizationId,
									params.id,
									body,
								),
							describeCompany,
						),
					),
				),
			{
				auth: { permission: "company:update" },
				params: idParamsSchema,
				body: companyStatusInputSchema,
				response: {
					200: dataEnvelope(companySchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Activate or inactivate a company"),
			},
		)
		.delete(
			"/:id",
			async ({ authContext, params }) => {
				await trackOperation("company.delete", { companyId: params.id }, () =>
					companies.delete(authContext.organizationId, params.id),
				);
				return noContent();
			},
			{
				auth: { permission: "company:delete" },
				params: idParamsSchema,
				response: { ...inputErrorResponses, ...problemResponses(404, 409) },
				detail: {
					...docs(
						"Delete a company",
						"Only a company without stores; otherwise 409 `conflict` with a `fix`.",
					),
					responses: { 204: { description: "Deleted" } },
				},
			},
		);
}
