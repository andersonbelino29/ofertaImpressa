import {
	DomainError,
	normalizeCnpj,
	normalizeZipCode,
} from "@offer-hub/kernel";
import type {
	AddressLookup,
	AddressSuggestion,
	CompanyLookup,
	CompanyRecord,
} from "./address";

export type GeoServiceDeps = {
	addresses: AddressLookup;
	companies?: CompanyLookup;
};

const CNPJ_ERRORS = {
	not_found: {
		status: 404,
		code: "not_found",
		message: "CNPJ não encontrado na base de consulta.",
	},
	error: {
		status: 502,
		code: "lookup_failed",
		message: "Não foi possível consultar o CNPJ agora.",
	},
	unavailable: {
		status: 503,
		code: "lookup_unavailable",
		message: "Serviço de consulta de CNPJ indisponível no momento.",
	},
} as const;

/** CEP and CNPJ lookups that fill the company and store forms. */
export class GeoService {
	constructor(private readonly deps: GeoServiceDeps) {}

	async lookupZipCode(raw: string): Promise<AddressSuggestion> {
		const zipCode = normalizeZipCode(raw);
		if (!zipCode) {
			throw DomainError.invalidInput([
				{ path: "cep", message: "Invalid CEP", code: "invalid" },
			]);
		}
		const address = await this.deps.addresses.byZipCode(zipCode);
		if (!address) {
			throw new DomainError("not_found", "CEP not found", {
				fix: "Check the CEP or fill in the address by hand.",
				details: { zipCode },
			});
		}
		return address;
	}

	/** Public data of a CNPJ, to fill the company and store forms. */
	async lookupCnpj(raw: string): Promise<CompanyRecord> {
		const cleaned = raw.replace(/[^0-9A-Za-z]/g, "").toUpperCase();
		if (cleaned.length !== 14) {
			throw DomainError.invalidInput([
				{
					path: "cnpj",
					message: "CNPJ deve conter 14 posições.",
					code: "invalid",
				},
			]);
		}
		const cnpj = normalizeCnpj(cleaned);
		if (!cnpj) {
			throw DomainError.invalidInput([
				{ path: "cnpj", message: "CNPJ inválido.", code: "invalid" },
			]);
		}
		const found = this.deps.companies
			? await this.deps.companies.byCnpj(cnpj)
			: ({ ok: false, reason: "unavailable" } as const);
		if (found.ok) return found.company;
		const error = CNPJ_ERRORS[found.reason];
		throw new DomainError(error.code, error.message, {
			status: error.status,
			fix: error.message,
			details: { cnpj },
		});
	}
}
