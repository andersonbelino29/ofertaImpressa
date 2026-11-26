export type RecordStatus = "active" | "inactive";

export const RECORD_STATUSES: readonly RecordStatus[] = ["active", "inactive"];

export type Page<T> = { items: T[]; nextCursor: string | null };

export type StatusSummary = { active: number; inactive: number; total: number };

/** `GET /v1/geo/cnpj/:cnpj`. */
export type CnpjLookup = {
	cnpj: string;
	legalName: string | null;
	tradeName: string | null;
	email: string | null;
	phone: string | null;
	zipCode: string | null;
	street: string | null;
	number: string | null;
	complement: string | null;
	neighborhood: string | null;
	city: string | null;
	state: string | null;
};

/** `GET /v1/geo/zip/:cep`. */
export type AddressSuggestion = {
	zipCode: string;
	street: string;
	complement: string | null;
	neighborhood: string;
	city: string;
	state: string;
};

/** Address block shared by stores and companies (form values, masked). */
export type AddressValues = {
	zipCode: string;
	street: string;
	number: string;
	complement: string;
	neighborhood: string;
	city: string;
	state: string;
};

export const ADDRESS_FIELDS = [
	"zipCode",
	"street",
	"number",
	"complement",
	"neighborhood",
	"city",
	"state",
] as const;
