import { z } from "zod";
import {
	addressInputFields,
	optionalText,
	requiredText,
} from "../shared/address.schemas";
import { COMPANY_STATUSES } from "./company";

export const companyInputSchema = z
	.object({
		legalName: requiredText(160, "Informe a Razão Social."),
		tradeName: requiredText(120, "Informe o Nome Fantasia."),
		cnpj: z
			.string()
			.trim()
			.min(14, "Informe ou consulte o CNPJ.")
			.max(20)
			.describe("With or without mask; numeric or alphanumeric (2026)"),
		email: z.email("Informe um e-mail válido.").max(160),
		whatsapp: z.string().trim().min(10, "Informe um WhatsApp válido.").max(20),
		phone: optionalText(20),
		...addressInputFields,
	})
	.meta({ id: "CompanyInput" });

export const companyPatchSchema = companyInputSchema
	.partial()
	.meta({ id: "CompanyPatch" });

export const companyStatusInputSchema = z
	.object({ status: z.enum(COMPANY_STATUSES) })
	.meta({ id: "CompanyStatusInput" });

export type CompanyInput = z.infer<typeof companyInputSchema>;
export type CompanyPatchInput = z.infer<typeof companyPatchSchema>;
