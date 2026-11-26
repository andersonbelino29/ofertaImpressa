import { defineRelationsPart } from "drizzle-orm";

import { companies } from "./companies";
import { stores } from "./stores";

export const storeNetworkRelations = defineRelationsPart(
	{ companies, stores },
	(r) => ({
		companies: {
			stores: r.many.stores({
				from: r.companies.id,
				to: r.stores.companyId,
			}),
		},
		stores: {
			company: r.one.companies({
				from: r.stores.companyId,
				to: r.companies.id,
			}),
		},
	}),
);
