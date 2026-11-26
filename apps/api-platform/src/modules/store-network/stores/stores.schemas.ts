import {
	csvEnumQuery,
	csvUuidQuery,
	pageQuerySchema,
	sortQuery,
	textQuery,
} from "@offer-hub/http";
import {
	openingHoursDaySchema,
	STORE_SORT_FIELDS,
	STORE_STATUSES,
	type StoreFilter,
	type StoreView,
} from "@offer-hub/store-network";
import { z } from "zod";
import { addressResponseFields } from "../shared.schemas";

export const storeSort = sortQuery(STORE_SORT_FIELDS, "name:asc");

export const storeFilterQuerySchema = z.object({
	search: textQuery().describe("Name, legal name, CNPJ or city (contains)"),
	status: csvEnumQuery(STORE_STATUSES),
	companyId: csvUuidQuery,
});

export const storeListQuerySchema = pageQuerySchema.extend({
	...storeFilterQuerySchema.shape,
	sort: storeSort.schema,
});

export const storeExportQuerySchema = storeFilterQuerySchema.extend({
	sort: storeSort.schema,
});

export function storeFilterOf(
	query: z.infer<typeof storeFilterQuerySchema>,
): StoreFilter {
	return {
		search: query.search || undefined,
		status: query.status,
		companyIds: query.companyId,
	};
}

export const storeSchema = z
	.object({
		id: z.uuid(),
		companyId: z.uuid(),
		companyName: z.string(),
		name: z.string().describe("Nome fantasia"),
		legalName: z.string(),
		slug: z.string(),
		cnpj: z.string().nullable().describe("14 characters, no mask"),
		phone: z.string().nullable().describe("Digits"),
		whatsapp: z.string().nullable().describe("Digits"),
		...addressResponseFields,
		logoUrl: z.string().nullable(),
		primaryColor: z.string(),
		secondaryColor: z.string(),
		openingHours: z.array(openingHoursDaySchema),
		timezone: z.string(),
		status: z.enum(STORE_STATUSES),
		createdAt: z.iso.datetime(),
		updatedAt: z.iso.datetime(),
	})
	.meta({ id: "Store" });

export function toStoreResponse(store: StoreView): z.infer<typeof storeSchema> {
	return {
		id: store.id,
		companyId: store.companyId,
		companyName: store.companyName,
		name: store.name,
		legalName: store.legalName,
		slug: store.slug,
		cnpj: store.cnpj,
		phone: store.phone,
		whatsapp: store.whatsapp,
		zipCode: store.zipCode,
		street: store.street,
		number: store.number,
		complement: store.complement,
		neighborhood: store.neighborhood,
		city: store.city,
		state: store.state,
		logoUrl: store.logoUrl,
		primaryColor: store.primaryColor,
		secondaryColor: store.secondaryColor,
		openingHours: store.openingHours,
		timezone: store.timezone,
		status: store.status,
		createdAt: store.createdAt.toISOString(),
		updatedAt: store.updatedAt.toISOString(),
	};
}

export const STORE_CSV_HEADER = [
	"nome_fantasia",
	"razao_social",
	"empresa",
	"cnpj",
	"telefone",
	"whatsapp",
	"cep",
	"logradouro",
	"numero",
	"complemento",
	"bairro",
	"cidade",
	"uf",
	"status",
];

const STATUS_LABELS = { active: "Ativa", inactive: "Inativa" } as const;

export function toStoreCsvRow(store: StoreView) {
	return [
		store.name,
		store.legalName,
		store.companyName,
		store.cnpj,
		store.phone,
		store.whatsapp,
		store.zipCode,
		store.street,
		store.number,
		store.complement,
		store.neighborhood,
		store.city,
		store.state,
		STATUS_LABELS[store.status],
	];
}
