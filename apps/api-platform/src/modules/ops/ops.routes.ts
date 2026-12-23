import type { BillingModule } from "@offer-hub/billing/module";
import { AppError, dataEnvelope, ok, problemResponses } from "@offer-hub/http";
import { Elysia } from "elysia";
import { z } from "zod";
import {
	bearerToken,
	issueOpsToken,
	type OpsCredentials,
	readOpsToken,
	verifyOpsLogin,
} from "./auth/ops-session";
import { opsTag } from "./ops.tag";
import type { OpsOrganizationsRepository } from "./organizations/ops-organizations.repository";
import {
	opsExtendTrialSchema,
	opsLoginSchema,
	opsOrganizationParamsSchema,
	opsOrganizationSchema,
	opsSessionSchema,
	opsSubscriptionPatchSchema,
	toOpsOrganizationResponse,
} from "./organizations/ops-organizations.schemas";

export type OpsRoutesDeps = {
	credentials: OpsCredentials;
	organizations: OpsOrganizationsRepository;
	billing: BillingModule;
	/** When false, login answers 503 (credentials not configured). */
	enabled: boolean;
};

function notConfigured(): never {
	throw new AppError(
		503,
		"ops_not_configured",
		"Ops console is not configured on this environment.",
		{ fix: "Set ADMIN_EMAIL and ADMIN_PASSWORD on the API." },
	);
}

export function opsRoutes(deps: OpsRoutesDeps) {
	return new Elysia({ name: "ops-routes", prefix: "/v1/ops" })
		.post(
			"/login",
			({ body }) => {
				if (!deps.enabled) notConfigured();
				if (!verifyOpsLogin(deps.credentials, body.email, body.password)) {
					throw new AppError(401, "unauthenticated", "Invalid credentials.", {
						fix: "Check the e-mail and password.",
					});
				}
				const now = Date.now();
				const token = issueOpsToken(deps.credentials, body.email, now);
				const session = readOpsToken(deps.credentials, token, now);
				return ok({
					token,
					email: session?.email ?? body.email.trim().toLowerCase(),
					expiresAt: new Date(session?.expiresAt ?? now).toISOString(),
				});
			},
			{
				body: opsLoginSchema,
				response: {
					200: dataEnvelope(opsSessionSchema),
					...problemResponses,
				},
				detail: {
					tags: [opsTag.name],
					summary: "Ops login",
					description:
						"Returns a Bearer token for `/v1/ops/*`. Credentials come from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.",
				},
			},
		)
		.guard({
			beforeHandle({ request }) {
				if (!deps.enabled) notConfigured();
				const session = readOpsToken(
					deps.credentials,
					bearerToken(request.headers.get("authorization") ?? undefined),
				);
				if (!session) {
					throw new AppError(401, "unauthenticated", "Ops session required.", {
						fix: "Sign in again on the ops console.",
					});
				}
			},
		})
		.get(
			"/organizations",
			async () => {
				const rows = await deps.organizations.list();
				return ok(rows.map(toOpsOrganizationResponse));
			},
			{
				response: {
					200: dataEnvelope(z.array(opsOrganizationSchema)),
					...problemResponses,
				},
				detail: {
					tags: [opsTag.name],
					summary: "List organizations",
					security: [{ bearerAuth: [] }],
				},
			},
		)
		.patch(
			"/organizations/:id/subscription",
			async ({ params, body }) => {
				if (!(await deps.organizations.hasOrganization(params.id))) {
					throw AppError.notFound("Organization not found.");
				}
				await deps.billing.subscriptions.patch(params.id, {
					...body,
					trialEndsAt:
						body.trialEndsAt === undefined
							? undefined
							: body.trialEndsAt
								? new Date(body.trialEndsAt)
								: null,
				});
				const rows = await deps.organizations.list();
				const row = rows.find((item) => item.id === params.id);
				if (!row) throw AppError.notFound("Organization not found.");
				return ok(toOpsOrganizationResponse(row));
			},
			{
				params: opsOrganizationParamsSchema,
				body: opsSubscriptionPatchSchema,
				response: {
					200: dataEnvelope(opsOrganizationSchema),
					...problemResponses,
				},
				detail: {
					tags: [opsTag.name],
					summary: "Patch subscription",
					security: [{ bearerAuth: [] }],
				},
			},
		)
		.post(
			"/organizations/:id/extend-trial",
			async ({ params, body }) => {
				if (!(await deps.organizations.hasOrganization(params.id))) {
					throw AppError.notFound("Organization not found.");
				}
				await deps.billing.subscriptions.extendTrial(params.id, body.days);
				const rows = await deps.organizations.list();
				const row = rows.find((item) => item.id === params.id);
				if (!row) throw AppError.notFound("Organization not found.");
				return ok(toOpsOrganizationResponse(row));
			},
			{
				params: opsOrganizationParamsSchema,
				body: opsExtendTrialSchema,
				response: {
					200: dataEnvelope(opsOrganizationSchema),
					...problemResponses,
				},
				detail: {
					tags: [opsTag.name],
					summary: "Extend free trial",
					security: [{ bearerAuth: [] }],
				},
			},
		);
}
