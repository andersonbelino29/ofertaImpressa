import { randomUUIDv7 } from "bun";
import {
	jsonb,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import {
	whatsappTemplateCategoryEnum,
	whatsappTemplateStatusEnum,
} from "./enums";

/** What fills each `{{n}}` of a template body, in order. */
export type WhatsappTemplateVariable = "name" | "store";

/**
 * A message template submitted to Meta through D-API. `body` keeps the text as
 * the user wrote it (`[NOME]`, `[LOJA]`); `variables` says what each `{{n}}`
 * sent to Meta stands for.
 */
export const whatsappTemplates = pgTable(
	"whatsapp_templates",
	{
		id: uuid("id")
			.primaryKey()
			.$defaultFn(() => randomUUIDv7()),
		organizationId: uuid("organization_id").notNull(),
		/** snake_case, as Meta requires. */
		name: text("name").notNull(),
		language: text("language").notNull(),
		category: whatsappTemplateCategoryEnum("category").notNull(),
		status: whatsappTemplateStatusEnum("status").notNull().default("pending"),
		body: text("body").notNull(),
		variables: jsonb("variables")
			.$type<WhatsappTemplateVariable[]>()
			.notNull()
			.default([]),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		uniqueIndex("whatsapp_templates_org_name_lang_uidx").on(
			table.organizationId,
			table.name,
			table.language,
		),
	],
);
