import type { RecordStatus } from "../../shared/model/types";

/** `GET /v1/companies/:id` (dates as ISO strings). */
export type Company = {
	id: string;
	legalName: string;
	tradeName: string;
	cnpj: string | null;
	email: string;
	whatsapp: string;
	phone: string | null;
	zipCode: string | null;
	street: string | null;
	number: string | null;
	complement: string | null;
	neighborhood: string | null;
	city: string | null;
	state: string | null;
	status: RecordStatus;
	storeCount: number;
	createdAt: string;
	updatedAt: string;
};

/** `POST /v1/companies` / `PATCH /v1/companies/:id` body. */
export type CompanyInput = {
	legalName: string;
	tradeName: string;
	cnpj: string | null;
	email: string;
	whatsapp: string;
	phone: string | null;
	zipCode: string | null;
	street: string | null;
	number: string | null;
	complement: string | null;
	neighborhood: string | null;
	city: string | null;
	state: string | null;
};
