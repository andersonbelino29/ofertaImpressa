import { defineRelationsPart } from "drizzle-orm";

import { promotionItems } from "./promotion-items";
import { promotions } from "./promotions";

export const promotionRelations = defineRelationsPart(
	{ promotions, promotionItems },
	(r) => ({
		promotions: {
			items: r.many.promotionItems({
				from: r.promotions.id,
				to: r.promotionItems.promotionId,
			}),
		},
		promotionItems: {
			promotion: r.one.promotions({
				from: r.promotionItems.promotionId,
				to: r.promotions.id,
			}),
		},
	}),
);
