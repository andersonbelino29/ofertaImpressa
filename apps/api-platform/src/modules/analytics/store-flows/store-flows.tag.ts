import type { OpenApiTag } from "@offer-hub/openapi";

export const storeFlowsTag = {
	name: "Store flows",
	description:
		"Fluxo da loja: fiscal coupons of a store on a day, the base of the print/flow rate. Saving replaces the value of the day.",
} satisfies OpenApiTag;
