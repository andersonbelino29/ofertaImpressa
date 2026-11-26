import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	dataEnvelope,
	inputErrorResponses,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { layoutInputSchema, layoutQuerySchema } from "@offer-hub/kiosks";
import type { KiosksModule } from "@offer-hub/kiosks/module";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import {
	layoutViewSchema,
	savedLayoutSchema,
	toLayoutViewResponse,
	toSavedLayoutResponse,
} from "./layouts.schemas";
import { kioskLayoutsTag } from "./layouts.tag";

const docs = (summary: string, description?: string) => ({
	tags: [kioskLayoutsTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

export function layoutsRoutes(deps: { auth: Auth; kiosks: KiosksModule }) {
	const { layouts } = deps.kiosks;

	return new Elysia({
		name: "kiosk-layouts-routes",
		prefix: "/v1/kiosk-layouts",
	})
		.use(authPlugin(deps.auth))
		.get(
			"",
			async ({ authContext, query }) =>
				ok(
					toLayoutViewResponse(
						await layouts.get(authContext.organizationId, query),
					),
				),
			{
				auth: { permission: "kiosk:read" },
				query: layoutQuerySchema,
				response: {
					200: dataEnvelope(layoutViewSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Resolved layout of a store or kiosk",
					"`source` says which row was used: `kiosk`, `store` (default row) or `default` (store branding + built-in defaults).",
				),
			},
		)
		.put(
			"",
			async ({ authContext, body }) =>
				ok(
					toSavedLayoutResponse(
						await trackOperation(
							"kiosk_layout.save",
							{ storeId: body.storeId, kioskId: body.kioskId ?? null },
							() => layouts.save(authContext.organizationId, body),
							(layout) => ({ layoutId: layout.id }),
						),
					),
				),
			{
				auth: { permission: "kiosk:update" },
				body: layoutInputSchema,
				response: {
					200: dataEnvelope(savedLayoutSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Save the layout of a store (default) or of one kiosk",
					"Upsert. `kioskId` omitted or null saves the store default. Title ≤ 48, message ≤ 160, button ≤ 48.",
				),
			},
		);
}
