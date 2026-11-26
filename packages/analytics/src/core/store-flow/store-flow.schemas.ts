import { isIsoDate } from "@offer-hub/kernel";
import { z } from "zod";
import { MAX_COUPONS, STORE_FLOW_ERROR } from "./store-flow";

const message = { error: STORE_FLOW_ERROR };

export const isoDaySchema = z
	.string(message)
	.refine(isIsoDate, message)
	.describe("Brasília calendar date (`YYYY-MM-DD`)");

export const storeFlowKeySchema = z
	.object({
		storeId: z.uuid(message),
		day: isoDaySchema,
	})
	.meta({ id: "StoreFlowKey" });

export const storeFlowInputSchema = storeFlowKeySchema
	.extend({
		coupons: z
			.number(message)
			.int(message)
			.min(0, message)
			.max(MAX_COUPONS, message)
			.describe(
				"Fiscal coupons of the day (0 when there was no movement). Replaces the previous value.",
			),
	})
	.meta({ id: "StoreFlowInput" });

export type StoreFlowKey = z.infer<typeof storeFlowKeySchema>;
export type StoreFlowInput = z.infer<typeof storeFlowInputSchema>;
