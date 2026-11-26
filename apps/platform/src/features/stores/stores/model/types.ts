import type { RecordStatus } from "../../shared/model/types";

export type OpeningHour = {
	/** 0 = Monday … 6 = Sunday. */
	weekday: number;
	open: boolean;
	/** `HH:MM`. */
	from: string;
	to: string;
};

/** `GET /v1/stores/:id` (dates as ISO strings). */
export type Store = {
	id: string;
	companyId: string;
	companyName: string | null;
	name: string;
	legalName: string | null;
	slug: string;
	cnpj: string | null;
	phone: string | null;
	whatsapp: string | null;
	zipCode: string | null;
	street: string | null;
	number: string | null;
	complement: string | null;
	neighborhood: string | null;
	city: string | null;
	state: string | null;
	logoUrl: string | null;
	primaryColor: string;
	secondaryColor: string;
	openingHours: OpeningHour[];
	timezone: string;
	status: RecordStatus;
	createdAt: string;
	updatedAt: string;
};

/** `POST /v1/stores` / `PATCH /v1/stores/:id` body. */
export type StoreInput = {
	companyId: string;
	name: string;
	legalName: string | null;
	cnpj: string | null;
	phone: string | null;
	whatsapp: string | null;
	zipCode: string | null;
	street: string | null;
	number: string | null;
	complement: string | null;
	neighborhood: string | null;
	city: string | null;
	state: string | null;
	logoUrl: string | null;
	primaryColor: string;
	secondaryColor: string;
	timezone?: string;
};
