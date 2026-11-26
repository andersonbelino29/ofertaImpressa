import { describe, expect, it } from "vitest";
import {
	type Company,
	companyFormSchema,
	companyFormToBody,
	companyToForm,
} from "./company-form";

const company: Company = {
	id: "c1",
	tradeName: "Mercado Central",
	legalName: "Mercado Central LTDA",
	cnpj: "11222333000181",
	email: "contato@central.com.br",
	whatsapp: "48999999999",
	phone: null,
};

describe("company form", () => {
	it("masks for the form and sends digits back", () => {
		const form = companyToForm(company);
		expect(form).toMatchObject({
			cnpj: "11.222.333/0001-81",
			whatsapp: "(48) 99999-9999",
			phone: "",
		});
		expect(
			companyFormToBody({ ...form, email: " Contato@Central.com.br " }),
		).toEqual({
			tradeName: "Mercado Central",
			legalName: "Mercado Central LTDA",
			cnpj: "11222333000181",
			phone: null,
			whatsapp: "48999999999",
			email: "contato@central.com.br",
		});
		expect(companyFormToBody({ ...form, phone: "(48) 3333-4444" }).phone).toBe(
			"4833334444",
		);
		expect(
			companyToForm({ ...company, cnpj: "", whatsapp: "" } as Company).cnpj,
		).toBe("");
	});

	it("requires names, e-mail and WhatsApp", () => {
		const schema = companyFormSchema((k) => k);
		const result = schema.safeParse({
			...companyToForm(company),
			tradeName: "",
			legalName: "",
			email: "x",
			whatsapp: "48",
		});
		expect(result.error?.issues.map((i) => i.message)).toEqual([
			"tradeNameRequired",
			"legalNameRequired",
			"contactRequired",
			"contactRequired",
		]);
		expect(schema.safeParse(companyToForm(company)).success).toBe(true);
	});
});
