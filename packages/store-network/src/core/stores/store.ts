import type { Address } from "../shared/address";
import type { OpeningHoursDay } from "./opening-hours";

export const STORE_STATUSES = ["active", "inactive"] as const;
export type StoreStatus = (typeof STORE_STATUSES)[number];

export const DEFAULT_PRIMARY_COLOR = "#078738";
export const DEFAULT_SECONDARY_COLOR = "#0bb34b";
export const DEFAULT_TIMEZONE = "America/Sao_Paulo";

/** Loja: where the Totens are and where the offers are published. */
export type Store = Address & {
	id: string;
	organizationId: string;
	companyId: string;
	/** Nome fantasia. */
	name: string;
	legalName: string;
	slug: string;
	cnpj: string | null;
	phone: string | null;
	whatsapp: string | null;
	logoUrl: string | null;
	primaryColor: string;
	secondaryColor: string;
	openingHours: OpeningHoursDay[];
	timezone: string;
	status: StoreStatus;
	createdAt: Date;
	updatedAt: Date;
};

export type StoreView = Store & { companyName: string };

export type NewStore = Omit<Store, "id">;

export type StorePatch = Partial<
	Omit<Store, "id" | "organizationId" | "createdAt">
>;
