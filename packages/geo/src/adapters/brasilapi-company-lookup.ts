import { isUf, normalizePhone } from "@offer-hub/kernel";
import { span } from "@offer-hub/telemetry";
import { z } from "zod";
import type { CompanyLookup, CompanyRecord } from "../address";
import type { FetchFn } from "./fetch-json";

const brasilApiSchema = z.object({
	cnpj: z.string(),
	razao_social: z.string(),
	nome_fantasia: z.string().nullish(),
	email: z.string().nullish(),
	ddd_telefone_1: z.string().nullish(),
	cep: z.string().nullish(),
	logradouro: z.string().nullish(),
	numero: z.string().nullish(),
	complemento: z.string().nullish(),
	bairro: z.string().nullish(),
	municipio: z.string().nullish(),
	uf: z.string().nullish(),
});

export type BrasilApiOptions = {
	fetch?: FetchFn;
	baseUrl?: string;
	timeoutMs?: number;
};

const orNull = (value: string | null | undefined) => {
	const text = value?.trim();
	return text ? text : null;
};

/** Title Case for the all-caps names of the Receita (`MERCADO SAO JOAO` → `Mercado Sao Joao`). */
function titleCase(value: string): string {
	return value
		.toLowerCase()
		.replace(
			/(^|[\s/-])(\p{L})/gu,
			(_, sep: string, letter: string) => sep + letter.toUpperCase(),
		)
		.replace(/\b(Ltda|Me|Epp|Eireli|S\/a)\b/gi, (w) => w.toUpperCase());
}

/**
 * CNPJ → public company data through BrasilAPI. 404 → `not_found`; other HTTP
 * errors → `error`; network/timeout → `unavailable`. Traced as `brasilapi.cnpj`.
 */
export function createBrasilApiCompanyLookup(
	options: BrasilApiOptions = {},
): CompanyLookup {
	const fetchFn = options.fetch ?? fetch;
	const baseUrl = options.baseUrl ?? "https://brasilapi.com.br/api/cnpj/v1";
	const timeoutMs = options.timeoutMs ?? 8000;

	return {
		byCnpj: (cnpj) =>
			span("brasilapi.cnpj", async (s) => {
				let response: Response;
				try {
					response = await fetchFn(`${baseUrl}/${cnpj}`, {
						signal: AbortSignal.timeout(timeoutMs),
						headers: { accept: "application/json" },
					});
				} catch {
					s.setAttribute("result", "unavailable");
					return { ok: false, reason: "unavailable" } as const;
				}
				if (response.status === 404) {
					s.setAttribute("result", "not_found");
					return { ok: false, reason: "not_found" } as const;
				}
				const parsed = response.ok
					? brasilApiSchema.safeParse(await response.json().catch(() => null))
					: null;
				if (!parsed?.success) {
					s.setAttribute("result", "error");
					return { ok: false, reason: "error" } as const;
				}
				const d = parsed.data;
				const legalName = titleCase(d.razao_social.trim());
				const uf = orNull(d.uf)?.toUpperCase() ?? null;
				const company: CompanyRecord = {
					cnpj,
					legalName,
					tradeName: orNull(d.nome_fantasia)
						? titleCase(d.nome_fantasia?.trim() ?? "")
						: legalName,
					email: orNull(d.email)?.toLowerCase() ?? null,
					phone: d.ddd_telefone_1 ? normalizePhone(d.ddd_telefone_1) : null,
					zipCode: orNull(d.cep)?.replace(/\D/g, "") || null,
					street: orNull(d.logradouro) ? titleCase(d.logradouro ?? "") : null,
					number: orNull(d.numero),
					complement: orNull(d.complemento),
					neighborhood: orNull(d.bairro) ? titleCase(d.bairro ?? "") : null,
					city: orNull(d.municipio) ? titleCase(d.municipio ?? "") : null,
					state: uf && isUf(uf) ? uf : null,
				};
				s.setAttribute("result", "ok");
				return { ok: true, company } as const;
			}),
	};
}
