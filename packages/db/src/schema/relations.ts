import { defineRelations } from "drizzle-orm";

import * as schema from "./index";

export const relations = {
	...defineRelations(schema),
	...schema.authRelations,
	...schema.storeNetworkRelations,
	...schema.kioskRelations,
	...schema.promotionRelations,
	...schema.crmRelations,
	...schema.communicationRelations,
};
