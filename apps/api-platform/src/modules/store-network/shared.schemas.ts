import { UFS } from "@offer-hub/kernel";
import { z } from "zod";

export const idParamsSchema = z.object({ id: z.uuid() });

export const addressResponseFields = {
	zipCode: z.string().nullable().describe("8 digits"),
	street: z.string().nullable(),
	number: z.string().nullable(),
	complement: z.string().nullable(),
	neighborhood: z.string().nullable(),
	city: z.string().nullable(),
	state: z.enum(UFS).nullable(),
};

export const statusSummarySchema = z
	.object({
		active: z.number().int(),
		inactive: z.number().int(),
		total: z.number().int(),
	})
	.meta({ id: "StatusSummary" });
