import { z } from "zod";
import {
	addressInputFields,
	optionalText,
	requiredText,
} from "../shared/address.schemas";
import { STORE_STATUSES } from "./store";

const color = z
	.string()
	.trim()
	.regex(/^#[0-9a-fA-F]{6}$/, "Use uma cor no formato #RRGGBB.")
	.overwrite((value) => value.toLowerCase());

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM.");

export const openingHoursDaySchema = z
	.object({
		weekday: z.number().int().min(0).max(6).describe("Monday = 0 … Sunday = 6"),
		open: z.boolean(),
		from: time,
		to: time,
	})
	.meta({ id: "OpeningHoursDay" });

export const openingHoursSchema = z.array(openingHoursDaySchema).max(7);

export const storeInputSchema = z
	.object({
		companyId: z.uuid(),
		name: requiredText(120, "Informe o Nome Fantasia."),
		legalName: requiredText(160, "Informe a Razão Social."),
		cnpj: optionalText(20).describe("Optional; with or without mask"),
		phone: optionalText(20),
		whatsapp: optionalText(20),
		...addressInputFields,
		logoUrl: z.url().max(1000).nullable().optional(),
		primaryColor: color.optional(),
		secondaryColor: color.optional(),
		openingHours: openingHoursSchema.optional(),
	})
	.meta({ id: "StoreInput" });

export const storePatchSchema = storeInputSchema
	.partial()
	.meta({ id: "StorePatch" });

export const storeStatusInputSchema = z
	.object({ status: z.enum(STORE_STATUSES) })
	.meta({ id: "StoreStatusInput" });

export const openingHoursInputSchema = z
	.object({ openingHours: openingHoursSchema })
	.meta({ id: "OpeningHoursInput" });

export type StoreInput = z.infer<typeof storeInputSchema>;
export type StorePatchInput = z.infer<typeof storePatchSchema>;
