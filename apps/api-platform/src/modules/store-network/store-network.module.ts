import type { Auth } from "@offer-hub/auth";
import type { StoreNetworkModule } from "@offer-hub/store-network/module";
import { Elysia } from "elysia";
import { companiesRoutes } from "./companies/companies.routes";
import { companiesTag } from "./companies/companies.tag";
import { storesRoutes } from "./stores/stores.routes";
import { storesTag } from "./stores/stores.tag";

export const storeNetworkTags = [storesTag, companiesTag];

export function storeNetworkModule(deps: {
	auth: Auth;
	storeNetwork: StoreNetworkModule;
}) {
	return new Elysia({ name: "store-network-module" })
		.use(storesRoutes(deps))
		.use(companiesRoutes(deps));
}
