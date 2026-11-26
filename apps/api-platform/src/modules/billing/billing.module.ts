import type { Auth } from "@offer-hub/auth";
import type { BillingModule } from "@offer-hub/billing/module";
import { Elysia } from "elysia";
import { accountRoutes } from "./account/account.routes";
import { accountTag } from "./account/account.tag";

export const billingTags = [accountTag];

export function billingModule(deps: { auth: Auth; billing: BillingModule }) {
	return new Elysia({ name: "billing-module" }).use(accountRoutes(deps));
}
