import { pgEnum } from "drizzle-orm/pg-core";

/** Origem: Totem, Simulação Totem, Importação, Manual. */
export const contactSourceEnum = pgEnum("contact_source", [
	"kiosk",
	"simulation",
	"import",
	"manual",
]);

export const contactStatusEnum = pgEnum("contact_status", [
	"active",
	"inactive",
]);
