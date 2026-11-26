import { z } from "zod";
import { isIsoDate } from "./period";

export const MAX_COUPONS = 2_147_483_647;
export const FLOW_ERROR =
	"Selecione a loja, a data e uma quantidade inteira válida.";

/** "Inserir fluxo da loja": the number comes from an `<input>` as text. */
export const flowFormSchema = z.object({
	storeId: z.string().min(1, FLOW_ERROR),
	day: z.string().refine((value) => isIsoDate(value), FLOW_ERROR),
	coupons: z
		.string()
		.trim()
		.refine(
			(value) =>
				/^\d+$/.test(value) &&
				Number(value) >= 0 &&
				Number(value) <= MAX_COUPONS,
			FLOW_ERROR,
		),
});

export type FlowFormValues = z.infer<typeof flowFormSchema>;

export function toFlowInput(values: FlowFormValues) {
	return {
		storeId: values.storeId,
		day: values.day,
		coupons: Number(values.coupons),
	};
}
