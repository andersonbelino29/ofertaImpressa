import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import type { GeoService } from "@offer-hub/geo";
import {
	dataEnvelope,
	inputErrorResponses,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { Elysia } from "elysia";
import {
	addressSuggestionSchema,
	cnpjParamsSchema,
	companyRecordSchema,
	zipParamsSchema,
} from "./geo.schemas";
import { geoTag } from "./geo.tag";

const docs = (summary: string, description: string) => ({
	tags: [geoTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

export function geoRoutes(deps: { auth: Auth; geo: GeoService }) {
	const { geo } = deps;

	return new Elysia({ name: "geo-routes", prefix: "/v1/geo" })
		.use(authPlugin(deps.auth))
		.get(
			"/zip/:cep",
			async ({ params }) => ok(await geo.lookupZipCode(params.cep)),
			{
				auth: true,
				params: zipParamsSchema,
				response: {
					200: dataEnvelope(addressSuggestionSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Address of a CEP",
					"404 when the CEP doesn't exist or the lookup service is down.",
				),
			},
		)
		.get(
			"/cnpj/:cnpj",
			async ({ params }) => ok(await geo.lookupCnpj(params.cnpj)),
			{
				auth: true,
				params: cnpjParamsSchema,
				response: {
					200: dataEnvelope(companyRecordSchema),
					...inputErrorResponses,
					...problemResponses(404, 502, 503),
				},
				detail: docs(
					"Public data of a CNPJ",
					"Receita Federal data through BrasilAPI, to fill company and store forms. 404 unknown CNPJ; 502/503 when the lookup fails.",
				),
			},
		);
}
