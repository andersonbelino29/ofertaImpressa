import type { companies, stores } from "@offer-hub/db/schema/store-network";
import { DomainError, type Uf } from "@offer-hub/kernel";
import type { Company } from "../core/companies/company";
import type { Store } from "../core/stores/store";

type CompanyRow = typeof companies.$inferSelect;
type StoreRow = typeof stores.$inferSelect;

export function toCompany(row: CompanyRow): Company {
	return { ...row, state: (row.state as Uf | null) ?? null };
}

export function toStore(row: StoreRow): Store {
	return { ...row, state: (row.state as Uf | null) ?? null };
}

const UNIQUE_FIELDS: Record<string, { field: string; message: string }> = {
	companies_org_cnpj_uidx: {
		field: "cnpj",
		message: "Já existe uma empresa com este CNPJ.",
	},
	stores_org_cnpj_uidx: {
		field: "cnpj",
		message: "Já existe uma loja com este CNPJ.",
	},
	stores_org_slug_uidx: { field: "name", message: "Nome de loja em uso." },
};

type PgError = { code?: string; constraint?: string; message?: string };

/** A unique-index violation becomes the same conflict the service would throw. */
export function mapUniqueViolation(error: unknown): unknown {
	const pg = ((error as { cause?: unknown })?.cause ?? error) as PgError;
	if (pg?.code !== "23505") return error;
	const known = Object.entries(UNIQUE_FIELDS).find(
		([constraint]) =>
			pg.constraint === constraint || pg.message?.includes(constraint),
	);
	if (!known) return DomainError.conflict("Registro já existe.");
	return DomainError.conflict(known[1].message, { field: known[1].field });
}
