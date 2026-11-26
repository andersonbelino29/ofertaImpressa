import { z } from "zod";
import {
	cnpjToApi,
	isValidCnpj,
	isValidPhone,
	isValidZipCode,
	phoneToApi,
	textOrNull,
	typeCnpj,
	typePhone,
	typeZipCode,
	zipToApi,
} from "../../shared/model/br-format";
import type { Company, CompanyInput } from "./types";

export type CompanyFormMessages = {
	cnpj: string;
	legalName: string;
	tradeName: string;
	email: string;
	emailInvalid: string;
	whatsapp: string;
	whatsappInvalid: string;
	phone: string;
	zipCode: string;
	state: string;
};

const optional = (check: (value: string) => boolean, message: string) =>
	z
		.string()
		.refine((value) => value.trim() === "" || check(value.trim()), message);

export function companyFormSchema(m: CompanyFormMessages) {
	return z.object({
		cnpj: optional(isValidCnpj, m.cnpj),
		tradeName: z.string().trim().min(1, m.tradeName).max(120),
		legalName: z.string().trim().min(1, m.legalName).max(160),
		email: z
			.string()
			.trim()
			.min(1, m.email)
			.pipe(z.email(m.emailInvalid).max(160)),
		whatsapp: z
			.string()
			.trim()
			.min(1, m.whatsapp)
			.refine((v) => v === "" || isValidPhone(v), m.whatsappInvalid),
		phone: optional(isValidPhone, m.phone),
		zipCode: optional(isValidZipCode, m.zipCode),
		street: z.string().max(160),
		number: z.string().max(20),
		complement: z.string().max(80),
		neighborhood: z.string().max(80),
		city: z.string().max(80),
		state: optional((v) => /^[A-Z]{2}$/.test(v), m.state),
	});
}

export type CompanyFormValues = z.infer<ReturnType<typeof companyFormSchema>>;

export const COMPANY_FORM_FIELDS = [
	"cnpj",
	"tradeName",
	"legalName",
	"email",
	"whatsapp",
	"phone",
	"zipCode",
	"street",
	"number",
	"complement",
	"neighborhood",
	"city",
	"state",
] as const;

export function emptyCompanyForm(): CompanyFormValues {
	return {
		cnpj: "",
		tradeName: "",
		legalName: "",
		email: "",
		whatsapp: "",
		phone: "",
		zipCode: "",
		street: "",
		number: "",
		complement: "",
		neighborhood: "",
		city: "",
		state: "",
	};
}

export function companyToForm(company: Company): CompanyFormValues {
	return {
		cnpj: company.cnpj ? typeCnpj(company.cnpj) : "",
		tradeName: company.tradeName,
		legalName: company.legalName,
		email: company.email ?? "",
		whatsapp: company.whatsapp ? typePhone(company.whatsapp) : "",
		phone: company.phone ? typePhone(company.phone) : "",
		zipCode: company.zipCode ? typeZipCode(company.zipCode) : "",
		street: company.street ?? "",
		number: company.number ?? "",
		complement: company.complement ?? "",
		neighborhood: company.neighborhood ?? "",
		city: company.city ?? "",
		state: company.state ?? "",
	};
}

export function toCompanyInput(values: CompanyFormValues): CompanyInput {
	return {
		cnpj: cnpjToApi(values.cnpj),
		tradeName: values.tradeName.trim(),
		legalName: values.legalName.trim(),
		email: values.email.trim().toLowerCase(),
		whatsapp: phoneToApi(values.whatsapp) ?? "",
		phone: phoneToApi(values.phone),
		zipCode: zipToApi(values.zipCode),
		street: textOrNull(values.street),
		number: textOrNull(values.number),
		complement: textOrNull(values.complement),
		neighborhood: textOrNull(values.neighborhood),
		city: textOrNull(values.city),
		state: textOrNull(values.state)?.toUpperCase() ?? null,
	};
}
