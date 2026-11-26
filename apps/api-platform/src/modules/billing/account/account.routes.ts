import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import type { BillingModule } from "@offer-hub/billing/module";
import { authErrorResponses, dataEnvelope, ok } from "@offer-hub/http";
import { Elysia } from "elysia";
import { accountSchema, toAccountResponse } from "./account.schemas";
import { accountTag } from "./account.tag";

export function accountRoutes(deps: { auth: Auth; billing: BillingModule }) {
	const { subscriptions } = deps.billing;

	return new Elysia({ name: "account-routes", prefix: "/v1/account" })
		.use(authPlugin(deps.auth))
		.get(
			"",
			async ({ authContext }) =>
				ok(
					toAccountResponse(
						await subscriptions.account(authContext.organizationId),
					),
				),
			{
				auth: true,
				response: {
					200: dataEnvelope(accountSchema),
					...authErrorResponses,
				},
				detail: {
					tags: [accountTag.name],
					summary: "Account status",
					description:
						"Any member. The first call of an organization starts its free trial (`TRIAL_DAYS`). `hasAccess: false` blocks the panel (trial ended or account suspended).",
					security: ANY_CREDENTIAL,
				},
			},
		);
}
