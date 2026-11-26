import { normalizeCnpj } from "@offer-hub/kernel";
import { typeCnpj, typePhone, typeZipCode } from "./br-format";
import type { AddressValues, CnpjLookup } from "./types";

export type LookupCnpj =
	| { kind: "ok"; value: string }
	| { kind: "empty" }
	| { kind: "invalid" };

/** The CNPJ typed in the form, ready for `/v1/geo/cnpj/:cnpj`. */
export function normalizeLookupCnpj(value: string): LookupCnpj {
	if (value.trim() === "") return { kind: "empty" };
	const cnpj = normalizeCnpj(value);
	return cnpj ? { kind: "ok", value: cnpj } : { kind: "invalid" };
}

/** Address of a CNPJ lookup as (masked) form values; missing parts are left out. */
export function addressFromLookup(result: CnpjLookup): Partial<AddressValues> {
	const out: Partial<AddressValues> = {};
	if (result.zipCode) out.zipCode = typeZipCode(result.zipCode);
	if (result.street) out.street = result.street;
	if (result.number) out.number = result.number;
	if (result.complement) out.complement = result.complement;
	if (result.neighborhood) out.neighborhood = result.neighborhood;
	if (result.city) out.city = result.city;
	if (result.state) out.state = result.state.toUpperCase();
	return out;
}

/** Contact/identity values of a lookup (masked); missing parts are left out. */
export function identityFromLookup(result: CnpjLookup) {
	return {
		cnpj: typeCnpj(result.cnpj),
		legalName: result.legalName ?? undefined,
		tradeName: result.tradeName ?? undefined,
		email: result.email ?? undefined,
		phone: result.phone ? typePhone(result.phone) : undefined,
	};
}
