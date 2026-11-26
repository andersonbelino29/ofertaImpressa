import { isUf } from "@offer-hub/kernel";
import { metrics, span } from "@offer-hub/telemetry";
import { z } from "zod";
import type { AddressLookup, AddressSuggestion } from "../address";
import { type FetchFn, fetchJson } from "./fetch-json";

const viaCepSchema = z.object({
	cep: z.string(),
	logradouro: z.string(),
	complemento: z.string().optional(),
	bairro: z.string(),
	localidade: z.string(),
	uf: z.string().refine(isUf),
});

export type ViaCepOptions = {
	fetch?: FetchFn;
	baseUrl?: string;
	timeoutMs?: number;
};

let duration: ReturnType<typeof metrics.histogram> | undefined;

/**
 * CEP → address through ViaCEP. Times out after 3 s; any failure (timeout,
 * HTTP error, unknown CEP, unexpected body) is `null`. Traced as `viacep.lookup`.
 */
export function createViaCepAddressLookup(
	options: ViaCepOptions = {},
): AddressLookup {
	const fetchFn = options.fetch ?? fetch;
	const baseUrl = options.baseUrl ?? "https://viacep.com.br/ws";
	const timeoutMs = options.timeoutMs ?? 3000;
	duration ??= metrics.histogram(
		"geo.address_lookup.duration",
		"CEP lookup duration, by result",
		"ms",
	);
	const histogram = duration;

	return {
		byZipCode: (zipCode) =>
			span("viacep.lookup", async (s) => {
				const started = performance.now();
				const response = await fetchJson(
					fetchFn,
					`${baseUrl}/${zipCode}/json/`,
					timeoutMs,
				);
				let result: string;
				let address: AddressSuggestion | null = null;
				if (!response.ok) {
					result = response.reason;
				} else {
					const parsed = viaCepSchema.safeParse(response.body);
					result = parsed.success ? "ok" : "not_found";
					if (parsed.success) {
						address = {
							zipCode,
							street: parsed.data.logradouro,
							complement: parsed.data.complemento || null,
							neighborhood: parsed.data.bairro,
							city: parsed.data.localidade,
							state: parsed.data.uf as AddressSuggestion["state"],
						};
					}
				}
				s.setAttribute("result", result);
				histogram.record(performance.now() - started, { result });
				return address;
			}),
	};
}
