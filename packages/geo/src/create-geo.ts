import { createBrasilApiCompanyLookup } from "./adapters/brasilapi-company-lookup";
import { createViaCepAddressLookup } from "./adapters/viacep-address-lookup";
import type { AddressLookup, CompanyLookup } from "./address";

/** The adapters for an app: CEP through ViaCEP, CNPJ through BrasilAPI. */
export function createGeo(): {
	addresses: AddressLookup;
	companies: CompanyLookup;
} {
	return {
		addresses: createViaCepAddressLookup(),
		companies: createBrasilApiCompanyLookup(),
	};
}
