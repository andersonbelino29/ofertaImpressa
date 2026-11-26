import type {
	AddressLookup,
	AddressSuggestion,
	CompanyLookup,
	CompanyLookupResult,
	CompanyRecord,
} from "../address";

export class FakeAddressLookup implements AddressLookup {
	readonly addresses = new Map<string, AddressSuggestion>();

	async byZipCode(zipCode: string) {
		return this.addresses.get(zipCode) ?? null;
	}
}

/** CNPJ → record; unknown CNPJs answer `not_found`, or `failure` when set. */
export class FakeCompanyLookup implements CompanyLookup {
	readonly companies = new Map<string, CompanyRecord>();
	failure: "error" | "unavailable" | null = null;

	async byCnpj(cnpj: string): Promise<CompanyLookupResult> {
		if (this.failure) return { ok: false, reason: this.failure };
		const company = this.companies.get(cnpj);
		return company ? { ok: true, company } : { ok: false, reason: "not_found" };
	}
}
