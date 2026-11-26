import { describe, expect, it } from "vitest";
import { companyFixture } from "../../testing";
import {
	type CompanyFormMessages,
	companyFormSchema,
	companyToForm,
	emptyCompanyForm,
	toCompanyInput,
} from "./company-form";

const messages: CompanyFormMessages = {
	cnpj: "cnpj",
	legalName: "legalName",
	tradeName: "tradeName",
	email: "email",
	emailInvalid: "emailInvalid",
	whatsapp: "whatsapp",
	whatsappInvalid: "whatsappInvalid",
	phone: "phone",
	zipCode: "zipCode",
	state: "state",
};
const schema = companyFormSchema(messages);
const issues = (values: unknown) => {
	const result = schema.safeParse(values);
	return result.success
		? []
		: result.error.issues.map((i) => `${i.path.join(".")}:${i.message}`);
};

describe("company form schema", () => {
	it("requires names, e-mail and WhatsApp", () => {
		expect(issues(emptyCompanyForm())).toEqual([
			"tradeName:tradeName",
			"legalName:legalName",
			"email:email",
			"whatsapp:whatsapp",
		]);
	});

	it("validates formats", () => {
		expect(
			issues({
				...companyToForm(companyFixture()),
				cnpj: "11.222",
				email: "nope",
				whatsapp: "123",
				phone: "1",
				zipCode: "1",
				state: "s",
			}),
		).toEqual([
			"cnpj:cnpj",
			"email:emailInvalid",
			"whatsapp:whatsappInvalid",
			"phone:phone",
			"zipCode:zipCode",
			"state:state",
		]);
		expect(issues(companyToForm(companyFixture()))).toEqual([]);
	});
});

describe("company form mapping", () => {
	it("masks the company into the form", () => {
		const form = companyToForm(
			companyFixture({ phone: "4833334444", cnpj: null, zipCode: null }),
		);
		expect(form).toMatchObject({
			cnpj: "",
			whatsapp: "(48) 99999-1234",
			phone: "(48) 3333-4444",
			zipCode: "",
		});
		const bare = companyToForm(
			companyFixture({
				whatsapp: "",
				street: null,
				number: null,
				complement: null,
				neighborhood: null,
				city: null,
				state: null,
			}),
		);
		expect(bare.whatsapp).toBe("");
		expect(bare.city).toBe("");
	});

	it("builds the API input", () => {
		expect(
			toCompanyInput({
				...emptyCompanyForm(),
				cnpj: "11.222.333/0001-81",
				tradeName: " Bom Preço ",
				legalName: "Bom Preço LTDA",
				email: " Contato@BomPreco.com.br ",
				whatsapp: "(48) 99999-1234",
				state: "sc",
			}),
		).toEqual({
			cnpj: "11222333000181",
			tradeName: "Bom Preço",
			legalName: "Bom Preço LTDA",
			email: "contato@bompreco.com.br",
			whatsapp: "48999991234",
			phone: null,
			zipCode: null,
			street: null,
			number: null,
			complement: null,
			neighborhood: null,
			city: null,
			state: "SC",
		});
		expect(toCompanyInput(emptyCompanyForm()).whatsapp).toBe("");
		expect(toCompanyInput(emptyCompanyForm()).state).toBeNull();
	});
});
