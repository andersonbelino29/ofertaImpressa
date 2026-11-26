import type { Uf } from "@offer-hub/kernel";

/** What a CEP resolves to (no number: a CEP covers a street segment). */
export type AddressSuggestion = {
	/** 8 digits. */
	zipCode: string;
	street: string;
	complement: string | null;
	neighborhood: string;
	city: string;
	state: Uf;
};

export interface AddressLookup {
	/** `null` when the CEP doesn't exist or the service failed/timed out. */
	byZipCode(zipCode: string): Promise<AddressSuggestion | null>;
}

/** Public data of a CNPJ (Receita Federal, through BrasilAPI). */
export type CompanyRecord = {
	/** 14 characters, no mask. */
	cnpj: string;
	legalName: string;
	/** Nome fantasia; the legal name when the company has none. */
	tradeName: string;
	email: string | null;
	/** Digits (DDD + number). */
	phone: string | null;
	zipCode: string | null;
	street: string | null;
	number: string | null;
	complement: string | null;
	neighborhood: string | null;
	city: string | null;
	state: Uf | null;
};

export type CompanyLookupResult =
	| { ok: true; company: CompanyRecord }
	| { ok: false; reason: "not_found" | "error" | "unavailable" };

export interface CompanyLookup {
	byCnpj(cnpj: string): Promise<CompanyLookupResult>;
}
