import {
	CONTACT_BULK_ACTIONS,
	CONTACT_SORT_FIELDS,
	CONTACT_SOURCES,
	CONTACT_STATUSES,
	CONTACT_TABS,
	type Contact,
	type ContactExportRow,
	type ContactFilter,
} from "@offer-hub/crm";
import {
	csvUuidQuery,
	pageQuerySchema,
	sortQuery,
	textQuery,
} from "@offer-hub/http";
import { maskPhone } from "@offer-hub/kernel";
import { z } from "zod";

export const idParamsSchema = z.object({ id: z.uuid() });

export const contactSort = sortQuery(CONTACT_SORT_FIELDS, "createdAt:desc");

export const contactFilterQuerySchema = z.object({
	tab: z
		.enum(CONTACT_TABS)
		.optional()
		.describe(
			"`new` = created in the last 72 h; `active` = active and not new; default `all`",
		),
	storeId: csvUuidQuery,
	search: textQuery().describe(
		"Name, WhatsApp digits or tag (contains, case-insensitive)",
	),
	listId: z.uuid().optional().describe("Only members of this list"),
	excludeListId: z
		.uuid()
		.optional()
		.describe("Only contacts that are not in this list"),
});

export const contactListQuerySchema = pageQuerySchema.extend({
	...contactFilterQuerySchema.shape,
	sort: contactSort.schema,
});

export const contactExportQuerySchema = contactFilterQuerySchema.extend({
	sort: contactSort.schema,
});

export const contactsSummaryQuerySchema = z.object({ storeId: csvUuidQuery });

export function contactFilterOf(
	query: z.infer<typeof contactFilterQuerySchema>,
): Omit<ContactFilter, "newSince"> {
	return {
		tab: query.tab,
		storeIds: query.storeId,
		search: query.search || undefined,
		listId: query.listId,
		excludeListId: query.excludeListId,
	};
}

export const contactSchema = z
	.object({
		id: z.uuid(),
		storeId: z.uuid(),
		name: z.string(),
		whatsapp: z.string().describe("11 digits (DDD + 9 + number), no mask"),
		consent: z.boolean(),
		consentAt: z.iso.datetime().nullable(),
		source: z.enum(CONTACT_SOURCES),
		status: z.enum(CONTACT_STATUSES),
		tags: z.array(z.string()),
		notes: z.string().nullable(),
		lastMessageAt: z.iso.datetime().nullable(),
		isNew: z.boolean().describe("Created in the last 72 h"),
		createdAt: z.iso.datetime(),
		updatedAt: z.iso.datetime(),
	})
	.meta({ id: "Contact" });

export type ContactResponse = z.infer<typeof contactSchema>;

const iso = (date: Date | null) => (date ? date.toISOString() : null);

export function toContactResponse(
	contact: Contact,
	isNew: boolean,
): ContactResponse {
	return {
		id: contact.id,
		storeId: contact.storeId,
		name: contact.name,
		whatsapp: contact.whatsapp,
		consent: contact.consent,
		consentAt: iso(contact.consentAt),
		source: contact.source,
		status: contact.status,
		tags: contact.tags,
		notes: contact.notes,
		lastMessageAt: iso(contact.lastMessageAt),
		isNew,
		createdAt: contact.createdAt.toISOString(),
		updatedAt: contact.updatedAt.toISOString(),
	};
}

export const contactsSummarySchema = z
	.object({
		total: z.number().int(),
		new72h: z.number().int(),
		active: z.number().int().describe("status active, new ones included"),
		consent: z.number().int(),
		inactive: z.number().int(),
		tabs: z
			.object({
				all: z.number().int(),
				new: z.number().int(),
				active: z.number().int(),
				inactive: z.number().int(),
			})
			.describe("Counts of the screen tabs"),
	})
	.meta({ id: "ContactsSummary" });

export const contactListRefSchema = z
	.object({ id: z.uuid(), name: z.string() })
	.meta({ id: "ContactListRef" });

export const contactBulkResultSchema = z
	.object({
		action: z.enum(CONTACT_BULK_ACTIONS),
		affected: z.number().int(),
		listId: z.uuid().nullable(),
	})
	.meta({ id: "ContactBulkResult" });

export const contactImportBodySchema = z.object({
	file: z.file().describe("`.xlsx`, `.xls` or `.csv` (NOME | WHATSAPP | TAGS)"),
	storeId: z.string().describe("Store that receives the contacts"),
});

export const contactImportResultSchema = z
	.object({
		imported: z.number().int(),
		updated: z.number().int(),
		skipped: z.array(z.object({ row: z.number().int(), reason: z.string() })),
	})
	.meta({ id: "ContactImportResult" });

export const CONTACT_CSV_HEADER = [
	"nome",
	"whatsapp",
	"loja",
	"origem",
	"status",
	"consentimento",
	"tags",
	"observacoes",
	"cadastrado_em",
	"ultima_mensagem_em",
];

export const SOURCE_LABELS: Record<Contact["source"], string> = {
	kiosk: "Totem",
	simulation: "Simulação Totem",
	import: "Importação",
	manual: "Manual",
};

const STATUS_LABELS: Record<Contact["status"], string> = {
	active: "Ativo",
	inactive: "Inativo",
};

export function toContactCsvRow(contact: ContactExportRow) {
	return [
		contact.name,
		maskPhone(contact.whatsapp),
		contact.storeName,
		SOURCE_LABELS[contact.source],
		STATUS_LABELS[contact.status],
		contact.consent ? "Sim" : "Não",
		contact.tags.join(", "),
		contact.notes,
		contact.createdAt.toISOString(),
		iso(contact.lastMessageAt),
	];
}
