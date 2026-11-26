import {
	csvEnumQuery,
	pageQuerySchema,
	sortQuery,
	textQuery,
} from "@offer-hub/http";
import {
	COMPANY_SORT_FIELDS,
	COMPANY_STATUSES,
	type CompanyFilter,
	type CompanyView,
} from "@offer-hub/store-network";
import { z } from "zod";
import { addressResponseFields } from "../shared.schemas";

export const companySort = sortQuery(COMPANY_SORT_FIELDS, "tradeName:asc");

export const companyListQuerySchema = pageQuerySchema.extend({
	search: textQuery().describe("Trade name, legal name or CNPJ (contains)"),
	status: csvEnumQuery(COMPANY_STATUSES),
	sort: companySort.schema,
});

export function companyFilterOf(
	query: z.infer<typeof companyListQuerySchema>,
): CompanyFilter {
	return { search: query.search || undefined, status: query.status };
}

export const companySchema = z
	.object({
		id: z.uuid(),
		legalName: z.string(),
		tradeName: z.string(),
		cnpj: z.string().describe("14 characters, no mask"),
		email: z.string(),
		whatsapp: z.string().describe("Digits"),
		phone: z.string().nullable(),
		...addressResponseFields,
		status: z.enum(COMPANY_STATUSES),
		storeCount: z.number().int(),
		createdAt: z.iso.datetime(),
		updatedAt: z.iso.datetime(),
	})
	.meta({ id: "Company" });

export function toCompanyResponse(
	company: CompanyView,
): z.infer<typeof companySchema> {
	return {
		id: company.id,
		legalName: company.legalName,
		tradeName: company.tradeName,
		cnpj: company.cnpj,
		email: company.email,
		whatsapp: company.whatsapp,
		phone: company.phone,
		zipCode: company.zipCode,
		street: company.street,
		number: company.number,
		complement: company.complement,
		neighborhood: company.neighborhood,
		city: company.city,
		state: company.state,
		status: company.status,
		storeCount: company.storeCount,
		createdAt: company.createdAt.toISOString(),
		updatedAt: company.updatedAt.toISOString(),
	};
}
