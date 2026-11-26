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
import { defaultWeek, isValidDay, weekOf } from "./opening-hours";
import type { OpeningHour, Store, StoreInput } from "./types";

export const DEFAULT_PRIMARY = "#078738";
export const DEFAULT_SECONDARY = "#0bb34b";
export const DEFAULT_TIMEZONE = "America/Sao_Paulo";

const HEX = /^#[0-9a-f]{6}$/i;
export const isHexColor = (value: string) => HEX.test(value);

export type StoreFormMessages = {
	company: string;
	legalName: string;
	name: string;
	cnpj: string;
	phone: string;
	whatsapp: string;
	zipCode: string;
	state: string;
	color: string;
	hours: string;
};

const optional = (check: (value: string) => boolean, message: string) =>
	z
		.string()
		.refine((value) => value.trim() === "" || check(value.trim()), message);

export function storeFormSchema(m: StoreFormMessages) {
	return z.object({
		cnpj: optional(isValidCnpj, m.cnpj),
		companyId: z.string().min(1, m.company),
		legalName: z.string().trim().min(1, m.legalName).max(160),
		name: z.string().trim().min(1, m.name).max(120),
		phone: optional(isValidPhone, m.phone),
		whatsapp: optional(isValidPhone, m.whatsapp),
		zipCode: optional(isValidZipCode, m.zipCode),
		street: z.string().max(160),
		number: z.string().max(20),
		complement: z.string().max(80),
		neighborhood: z.string().max(80),
		city: z.string().max(80),
		state: optional((v) => /^[A-Z]{2}$/.test(v), m.state),
		primaryColor: z.string().regex(HEX, m.color),
		secondaryColor: z.string().regex(HEX, m.color),
		logoUrl: z.string().nullable(),
		openingHours: z
			.array(
				z.object({
					weekday: z.number(),
					open: z.boolean(),
					from: z.string(),
					to: z.string(),
				}),
			)
			.refine((days) => days.every(isValidDay), m.hours),
	});
}

export type StoreFormValues = z.infer<ReturnType<typeof storeFormSchema>>;

/** Form fields the server may point an error at. */
export const STORE_FORM_FIELDS = [
	"cnpj",
	"companyId",
	"legalName",
	"name",
	"phone",
	"whatsapp",
	"zipCode",
	"street",
	"number",
	"complement",
	"neighborhood",
	"city",
	"state",
	"primaryColor",
	"secondaryColor",
	"logoUrl",
	"openingHours",
] as const;

export function emptyStoreForm(companyId = ""): StoreFormValues {
	return {
		cnpj: "",
		companyId,
		legalName: "",
		name: "",
		phone: "",
		whatsapp: "",
		zipCode: "",
		street: "",
		number: "",
		complement: "",
		neighborhood: "",
		city: "",
		state: "",
		primaryColor: DEFAULT_PRIMARY,
		secondaryColor: DEFAULT_SECONDARY,
		logoUrl: null,
		openingHours: defaultWeek(),
	};
}

export function storeToForm(store: Store): StoreFormValues {
	return {
		cnpj: store.cnpj ? typeCnpj(store.cnpj) : "",
		companyId: store.companyId,
		legalName: store.legalName ?? "",
		name: store.name,
		phone: store.phone ? typePhone(store.phone) : "",
		whatsapp: store.whatsapp ? typePhone(store.whatsapp) : "",
		zipCode: store.zipCode ? typeZipCode(store.zipCode) : "",
		street: store.street ?? "",
		number: store.number ?? "",
		complement: store.complement ?? "",
		neighborhood: store.neighborhood ?? "",
		city: store.city ?? "",
		state: store.state ?? "",
		primaryColor: store.primaryColor || DEFAULT_PRIMARY,
		secondaryColor: store.secondaryColor || DEFAULT_SECONDARY,
		logoUrl: store.logoUrl,
		openingHours: weekOf(store.openingHours),
	};
}

export function toStoreInput(values: StoreFormValues): StoreInput {
	return {
		companyId: values.companyId,
		name: values.name.trim(),
		legalName: textOrNull(values.legalName),
		cnpj: cnpjToApi(values.cnpj),
		phone: phoneToApi(values.phone),
		whatsapp: phoneToApi(values.whatsapp),
		zipCode: zipToApi(values.zipCode),
		street: textOrNull(values.street),
		number: textOrNull(values.number),
		complement: textOrNull(values.complement),
		neighborhood: textOrNull(values.neighborhood),
		city: textOrNull(values.city),
		state: textOrNull(values.state)?.toUpperCase() ?? null,
		logoUrl: values.logoUrl,
		primaryColor: values.primaryColor.toLowerCase(),
		secondaryColor: values.secondaryColor.toLowerCase(),
	};
}

/** `PUT /v1/stores/:id/opening-hours` body. */
export function toOpeningHours(values: StoreFormValues): OpeningHour[] {
	return values.openingHours.map((day) => ({
		weekday: day.weekday,
		open: day.open,
		from: day.from,
		to: day.to,
	}));
}
