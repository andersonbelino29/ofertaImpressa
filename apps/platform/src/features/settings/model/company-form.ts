import { z } from "zod";
import { digitsOnly, formatCnpj, formatPhone } from "@/lib/br";

/** `GET /v1/companies` item (store-network). */
export type Company = {
	id: string;
	tradeName: string;
	legalName: string;
	cnpj: string;
	email: string;
	whatsapp: string;
	phone: string | null;
	city?: string | null;
	state?: string | null;
	status?: "active" | "inactive";
};

export type CompanyFormValues = {
	tradeName: string;
	legalName: string;
	cnpj: string;
	phone: string;
	whatsapp: string;
	email: string;
};

export function companyToForm(company: Company): CompanyFormValues {
	return {
		tradeName: company.tradeName ?? "",
		legalName: company.legalName ?? "",
		cnpj: formatCnpj(company.cnpj ?? ""),
		phone: formatPhone(company.phone ?? ""),
		whatsapp: formatPhone(company.whatsapp ?? ""),
		email: company.email ?? "",
	};
}

/** What `PATCH /v1/companies/:id` receives: digits only, phone `null` when empty. */
export function companyFormToBody(values: CompanyFormValues) {
	const phone = digitsOnly(values.phone);
	return {
		tradeName: values.tradeName.trim(),
		legalName: values.legalName.trim(),
		cnpj: values.cnpj.replace(/[^0-9A-Za-z]/g, "").toUpperCase(),
		phone: phone || null,
		whatsapp: digitsOnly(values.whatsapp),
		email: values.email.trim().toLowerCase(),
	};
}

type Translate = (key: string) => string;

/** MVP: "E-mail e WhatsApp são obrigatórios." plus the names. */
export function companyFormSchema(t: Translate) {
	return z.object({
		tradeName: z.string().trim().min(2, t("tradeNameRequired")),
		legalName: z.string().trim().min(2, t("legalNameRequired")),
		cnpj: z.string(),
		phone: z.string(),
		whatsapp: z.string().refine((value) => digitsOnly(value).length >= 10, {
			message: t("contactRequired"),
		}),
		email: z
			.string()
			.trim()
			.pipe(z.email(t("contactRequired"))),
	});
}
