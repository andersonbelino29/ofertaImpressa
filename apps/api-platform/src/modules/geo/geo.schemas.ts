import { UFS } from "@offer-hub/kernel";
import { z } from "zod";

export const zipParamsSchema = z.object({
	cep: z.string().min(8).max(10).describe("CEP, with or without mask"),
});

export const addressSuggestionSchema = z
	.object({
		zipCode: z.string(),
		street: z.string(),
		complement: z.string().nullable(),
		neighborhood: z.string(),
		city: z.string(),
		state: z.enum(UFS),
	})
	.meta({ id: "AddressSuggestion" });

export const cnpjParamsSchema = z.object({
	cnpj: z.string().min(1).max(20).describe("CNPJ, with or without mask"),
});

export const companyRecordSchema = z
	.object({
		cnpj: z.string(),
		legalName: z.string(),
		tradeName: z.string(),
		email: z.string().nullable(),
		phone: z.string().nullable(),
		zipCode: z.string().nullable(),
		street: z.string().nullable(),
		number: z.string().nullable(),
		complement: z.string().nullable(),
		neighborhood: z.string().nullable(),
		city: z.string().nullable(),
		state: z.enum(UFS).nullable(),
	})
	.meta({ id: "CompanyRecord" });
