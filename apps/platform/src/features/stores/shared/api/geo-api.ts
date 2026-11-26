import type { ApiClient, Envelope } from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";
import type { AddressSuggestion, CnpjLookup } from "../model/types";

/** Lookups (CNPJ, CEP) and the logo upload shared by Lojas and Empresas. */
export function createGeoApi(platform: ApiClient = platformApi) {
	return {
		cnpj: (cnpj: string) =>
			platform
				.get<Envelope<CnpjLookup>>(`/v1/geo/cnpj/${encodeURIComponent(cnpj)}`)
				.then((body) => body.data),
		zip: (cep: string) =>
			platform
				.get<Envelope<AddressSuggestion>>(
					`/v1/geo/zip/${encodeURIComponent(cep)}`,
				)
				.then((body) => body.data),
		uploadLogo: (file: File) => {
			const form = new FormData();
			form.append("file", file);
			return platform
				.upload<Envelope<{ url: string; key: string }>>(
					"/v1/uploads/logos",
					form,
				)
				.then((body) => body.data);
		},
	};
}

export const geoApi = createGeoApi();
