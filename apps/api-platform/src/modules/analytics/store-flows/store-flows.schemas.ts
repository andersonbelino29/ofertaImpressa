import type { StoreDailyFlow, StoreFlowValue } from "@offer-hub/analytics";
import { z } from "zod";

export const storeFlowValueSchema = z
	.object({
		storeId: z.uuid(),
		day: z.string().describe("`YYYY-MM-DD` (Brasília)"),
		coupons: z
			.number()
			.int()
			.nullable()
			.describe("Null when the day was never informed"),
		updatedAt: z.iso.datetime().nullable(),
	})
	.meta({ id: "StoreFlowValue" });

export const storeFlowSchema = storeFlowValueSchema
	.extend({ coupons: z.number().int(), updatedAt: z.iso.datetime() })
	.meta({ id: "StoreFlow" });

export function toStoreFlowValueResponse(
	value: StoreFlowValue,
): z.infer<typeof storeFlowValueSchema> {
	return {
		storeId: value.storeId,
		day: value.day,
		coupons: value.coupons,
		updatedAt: value.updatedAt?.toISOString() ?? null,
	};
}

export function toStoreFlowResponse(
	flow: StoreDailyFlow,
): z.infer<typeof storeFlowSchema> {
	return {
		storeId: flow.storeId,
		day: flow.day,
		coupons: flow.coupons,
		updatedAt: flow.updatedAt.toISOString(),
	};
}
