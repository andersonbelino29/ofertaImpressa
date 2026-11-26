import type { Auth } from "@offer-hub/auth";
import type { PromotionsModule } from "@offer-hub/promotions/module";
import { Elysia } from "elysia";
import { promotionErpRoutes } from "./erp/erp.routes";
import { promotionErpTag } from "./erp/erp.tag";
import { promotionImportsRoutes } from "./imports/imports.routes";
import { promotionImportsTag } from "./imports/imports.tag";
import { promotionsRoutes } from "./promotions/promotions.routes";
import { promotionsTag } from "./promotions/promotions.tag";

export const promotionsTags = [
	promotionsTag,
	promotionImportsTag,
	promotionErpTag,
];

export function promotionsModule(deps: {
	auth: Auth;
	promotions: PromotionsModule;
}) {
	return new Elysia({ name: "promotions-module" })
		.use(promotionErpRoutes(deps))
		.use(promotionImportsRoutes(deps))
		.use(promotionsRoutes(deps));
}
