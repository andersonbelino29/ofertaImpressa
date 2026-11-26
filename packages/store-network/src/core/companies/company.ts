import type { Address } from "../shared/address";

export const COMPANY_STATUSES = ["active", "inactive"] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

/** Empresa: the retailer's legal entity (razão social, CNPJ, contacts). */
export type Company = Address & {
	id: string;
	organizationId: string;
	legalName: string;
	tradeName: string;
	cnpj: string;
	email: string;
	whatsapp: string;
	phone: string | null;
	status: CompanyStatus;
	createdAt: Date;
	updatedAt: Date;
};

export type CompanyView = Company & { storeCount: number };

export type NewCompany = Omit<Company, "id">;

export type CompanyPatch = Partial<
	Omit<Company, "id" | "organizationId" | "createdAt">
>;
