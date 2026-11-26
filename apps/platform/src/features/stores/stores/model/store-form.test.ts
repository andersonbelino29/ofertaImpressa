import { describe, expect, it } from "vitest";
import { storeFixture } from "../../testing";
import { contrastText, luminance } from "./colors";
import { LOGO_MAX_BYTES, logoFileError } from "./logo";
import {
	dayRange,
	defaultWeek,
	isTime,
	isValidDay,
	weekOf,
} from "./opening-hours";
import {
	emptyStoreForm,
	isHexColor,
	type StoreFormMessages,
	storeFormSchema,
	storeToForm,
	toOpeningHours,
	toStoreInput,
} from "./store-form";

const messages: StoreFormMessages = {
	company: "company",
	legalName: "legalName",
	name: "name",
	cnpj: "cnpj",
	phone: "phone",
	whatsapp: "whatsapp",
	zipCode: "zipCode",
	state: "state",
	color: "color",
	hours: "hours",
};
const schema = storeFormSchema(messages);
const issues = (values: unknown) => {
	const result = schema.safeParse(values);
	return result.success
		? []
		: result.error.issues.map((i) => `${i.path.join(".")}:${i.message}`);
};

describe("store form schema", () => {
	it("requires company, legal name and trade name", () => {
		expect(issues(emptyStoreForm())).toEqual([
			"companyId:company",
			"legalName:legalName",
			"name:name",
		]);
	});

	it("accepts a complete store", () => {
		expect(issues(storeToForm(storeFixture()))).toEqual([]);
	});

	it("validates CNPJ, phones, CEP, UF, colors and hours", () => {
		const values = {
			...storeToForm(storeFixture()),
			cnpj: "11.222.333/0001-00",
			phone: "(48) 1",
			whatsapp: "123",
			zipCode: "880",
			state: "S",
			primaryColor: "green",
			secondaryColor: "#12345",
			openingHours: [{ weekday: 0, open: true, from: "20:00", to: "08:00" }],
		};
		expect(issues(values)).toEqual([
			"cnpj:cnpj",
			"phone:phone",
			"whatsapp:whatsapp",
			"zipCode:zipCode",
			"state:state",
			"primaryColor:color",
			"secondaryColor:color",
			"openingHours:hours",
		]);
	});
});

describe("store form mapping", () => {
	it("masks a store into the form, filling the 7 days", () => {
		const form = storeToForm(storeFixture({ cnpj: null, phone: null }));
		expect(form.cnpj).toBe("");
		expect(form.phone).toBe("");
		expect(form.whatsapp).toBe("(48) 99999-1234");
		expect(form.zipCode).toBe("88010-000");
		expect(form.openingHours).toHaveLength(7);
		expect(form.openingHours[1]).toEqual({
			weekday: 1,
			open: false,
			from: "08:00",
			to: "20:00",
		});
		expect(form.openingHours[6]).toEqual({
			weekday: 6,
			open: false,
			from: "08:00",
			to: "12:00",
		});
		const bare = storeToForm(
			storeFixture({
				legalName: null,
				whatsapp: null,
				zipCode: null,
				street: null,
				number: null,
				neighborhood: null,
				city: null,
				state: null,
				primaryColor: "",
				secondaryColor: "",
			}),
		);
		expect(bare.primaryColor).toBe("#078738");
		expect(bare.secondaryColor).toBe("#0bb34b");
		expect(bare.legalName).toBe("");
	});

	it("builds the API input with nulls for empty fields", () => {
		const values = {
			...emptyStoreForm("c-1"),
			legalName: " Bom Preço LTDA ",
			name: " Centro ",
			cnpj: "11.222.333/0001-81",
			whatsapp: "(48) 99999-1234",
			zipCode: "88010-000",
			state: "sc",
			primaryColor: "#AABBCC",
		};
		expect(toStoreInput(values)).toEqual({
			companyId: "c-1",
			name: "Centro",
			legalName: "Bom Preço LTDA",
			cnpj: "11222333000181",
			phone: null,
			whatsapp: "48999991234",
			zipCode: "88010000",
			street: null,
			number: null,
			complement: null,
			neighborhood: null,
			city: null,
			state: "SC",
			logoUrl: null,
			primaryColor: "#aabbcc",
			secondaryColor: "#0bb34b",
		});
		expect(toStoreInput({ ...values, state: "" }).state).toBeNull();
		expect(toOpeningHours(values)).toEqual(defaultWeek());
	});
});

describe("opening hours", () => {
	it("defaults to Monday–Saturday 08:00–20:00", () => {
		const week = defaultWeek();
		expect(week.filter((d) => d.open).map((d) => d.weekday)).toEqual([
			0, 1, 2, 3, 4, 5,
		]);
		expect(weekOf(null)).toHaveLength(7);
	});

	it("validates open days only", () => {
		expect(isTime("23:59")).toBe(true);
		expect(isTime("24:00")).toBe(false);
		expect(isValidDay({ weekday: 0, open: false, from: "", to: "" })).toBe(
			true,
		);
		expect(
			isValidDay({ weekday: 0, open: true, from: "08:00", to: "08:00" }),
		).toBe(false);
		expect(
			isValidDay({ weekday: 0, open: true, from: "08:00", to: "18:00" }),
		).toBe(true);
		expect(
			dayRange({ weekday: 0, open: true, from: "08:00", to: "18:00" }),
		).toBe("08:00–18:00");
		expect(
			dayRange({ weekday: 0, open: false, from: "08:00", to: "18:00" }),
		).toBeNull();
	});
});

describe("colors and logo", () => {
	it("checks hex colors and picks a readable text color", () => {
		expect(isHexColor("#078738")).toBe(true);
		expect(isHexColor("078738")).toBe(false);
		expect(luminance("nope")).toBeNull();
		expect(contrastText("#ffffff")).toBe("#102c20");
		expect(contrastText("#078738")).toBe("#ffffff");
		expect(contrastText("#010101")).toBe("#ffffff");
		expect(contrastText("bad")).toBe("#ffffff");
	});

	it("checks the logo file before uploading", () => {
		expect(logoFileError({ type: "image/png", size: 10 })).toBeNull();
		expect(logoFileError({ type: "application/pdf", size: 10 })).toBe("type");
		expect(
			logoFileError({ type: "image/webp", size: LOGO_MAX_BYTES + 1 }),
		).toBe("size");
	});
});
