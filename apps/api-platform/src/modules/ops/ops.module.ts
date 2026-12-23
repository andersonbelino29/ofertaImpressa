import type { BillingModule } from "@offer-hub/billing/module";
import type { Database } from "@offer-hub/db";
import { Elysia } from "elysia";
import type { OpsCredentials } from "./auth/ops-session";
import { opsRoutes } from "./ops.routes";
import { opsTag } from "./ops.tag";
import { createOpsOrganizationsRepository } from "./organizations/ops-organizations.repository";

export const opsTags = [opsTag];

export type OpsModuleDeps = {
	db: Database;
	billing: BillingModule;
	credentials: OpsCredentials;
};

export function opsModule(deps: OpsModuleDeps) {
	const enabled = Boolean(
		deps.credentials.email.trim() && deps.credentials.password,
	);
	return new Elysia({ name: "ops-module" }).use(
		opsRoutes({
			credentials: deps.credentials,
			organizations: createOpsOrganizationsRepository(deps.db),
			billing: deps.billing,
			enabled,
		}),
	);
}
