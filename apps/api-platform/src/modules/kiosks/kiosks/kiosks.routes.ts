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
	type Kiosk,
	kioskActivationInputSchema,
	kioskInputSchema,
	kioskPatchSchema,
	kioskStatusInputSchema,
} from "@offer-hub/kiosks";
import type { KiosksModule } from "@offer-hub/kiosks/module";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import {
	idParamsSchema,
	kioskFilterOf,
	kioskListQuerySchema,
	kioskSchema,
	kioskSort,
	kiosksSummarySchema,
	toKioskResponse,
} from "./kiosks.schemas";
import { kiosksTag } from "./kiosks.tag";

const docs = (summary: string, description?: string) => ({
	tags: [kiosksTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

const describeKiosk = (kiosk: Kiosk) => ({
	kioskId: kiosk.id,
	kioskStatus: kiosk.status,
});

export function kiosksRoutes(deps: { auth: Auth; kiosks: KiosksModule }) {
	const { kiosks } = deps.kiosks;

	return new Elysia({ name: "kiosks-routes", prefix: "/v1/kiosks" })
		.use(authPlugin(deps.auth))
		.get(
			"",
			async ({ authContext, query }) => {
				const page = await kiosks.list(
					authContext.organizationId,
					kioskFilterOf(query),
					kioskSort.parse(query.sort),
					{ limit: query.limit, cursor: query.cursor },
				);
				return list({
					items: page.items.map(toKioskResponse),
					page: {
						limit: query.limit,
						nextCursor: page.nextCursor,
						hasMore: page.nextCursor !== null,
					},
				});
			},
			{
				auth: { permission: "kiosk:read" },
				query: kioskListQuerySchema,
				response: { 200: listEnvelope(kioskSchema), ...inputErrorResponses },
				detail: docs(
					"List kiosks",
					"Filters take comma-separated values (`status=active,inactive`, `storeId=a,b`).",
				),
			},
		)
		.get(
			"/summary",
			async ({ authContext }) =>
				ok(await kiosks.summary(authContext.organizationId)),
			{
				auth: { permission: "kiosk:read" },
				response: {
					200: dataEnvelope(kiosksSummarySchema),
					...authErrorResponses,
				},
				detail: docs(
					"Kiosk totals",
					"Total, active, pending activation and inactive.",
				),
			},
		)
		.get(
			"/:id",
			async ({ authContext, params }) =>
				ok(
					toKioskResponse(
						await kiosks.get(authContext.organizationId, params.id),
					),
				),
			{
				auth: { permission: "kiosk:read" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(kioskSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Get a kiosk"),
			},
		)
		.post(
			"",
			async ({ authContext, body }) =>
				created(
					toKioskResponse(
						await trackOperation(
							"kiosk.create",
							{ storeId: body.storeId },
							() => kiosks.create(authContext.organizationId, body),
							describeKiosk,
						),
					),
				),
			{
				auth: { permission: "kiosk:create" },
				body: kioskInputSchema,
				response: {
					201: dataEnvelope(kioskSchema),
					...inputErrorResponses,
				},
				detail: docs(
					"Create a kiosk",
					"Born `pending_activation`, without code. The store must be active (400 on `storeId`).",
				),
			},
		)
		.patch(
			"/:id",
			async ({ authContext, params, body }) =>
				ok(
					toKioskResponse(
						await trackOperation(
							"kiosk.update",
							{ kioskId: params.id },
							() => kiosks.update(authContext.organizationId, params.id, body),
							describeKiosk,
						),
					),
				),
			{
				auth: { permission: "kiosk:update" },
				params: idParamsSchema,
				body: kioskPatchSchema,
				response: {
					200: dataEnvelope(kioskSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Update a kiosk", "The license code is never edited."),
			},
		)
		.delete(
			"/:id",
			async ({ authContext, params }) => {
				await trackOperation("kiosk.delete", { kioskId: params.id }, () =>
					kiosks.delete(authContext.organizationId, params.id),
				);
				return noContent();
			},
			{
				auth: { permission: "kiosk:delete" },
				params: idParamsSchema,
				response: { ...inputErrorResponses, ...problemResponses(404, 409) },
				detail: {
					...docs(
						"Delete a kiosk",
						"Only while `pending_activation`; otherwise 409 `conflict` with a `fix` (inactivate it).",
					),
					responses: { 204: { description: "Deleted" } },
				},
			},
		)
		.post(
			"/:id/activate",
			async ({ authContext, params, body }) =>
				ok(
					toKioskResponse(
						await trackOperation(
							"kiosk.activate",
							{ kioskId: params.id, plan: body.plan },
							() =>
								kiosks.activate(authContext.organizationId, params.id, body),
							(kiosk) => ({ ...describeKiosk(kiosk), kioskCode: kiosk.code }),
						),
					),
				),
			{
				auth: { permission: "kiosk:update" },
				params: idParamsSchema,
				body: kioskActivationInputSchema,
				response: {
					200: dataEnvelope(kioskSchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs(
					"Activate a kiosk (homologation license)",
					"No real charge. The kiosk becomes `active` with its permanent 10-hex `code`. 409 `invalid_transition` when already activated.",
				),
			},
		)
		.post(
			"/:id/status",
			async ({ authContext, params, body }) =>
				ok(
					toKioskResponse(
						await trackOperation(
							"kiosk.change_status",
							{ kioskId: params.id, toStatus: body.status },
							() =>
								kiosks.changeStatus(
									authContext.organizationId,
									params.id,
									body,
								),
							describeKiosk,
						),
					),
				),
			{
				auth: { permission: "kiosk:update" },
				params: idParamsSchema,
				body: kioskStatusInputSchema,
				response: {
					200: dataEnvelope(kioskSchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs(
					"Enable or inactivate a kiosk",
					"Only `active ↔ inactive`; a kiosk waiting for activation is 409 `invalid_transition`.",
				),
			},
		);
}
