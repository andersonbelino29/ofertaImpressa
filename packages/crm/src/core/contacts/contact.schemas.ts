import { normalizeMobile } from "@offer-hub/kernel";
import { z } from "zod";
import {
	CONTACT_NAME_MAX,
	CONTACT_NAME_MIN,
	CONTACT_NOTES_MAX,
	CONTACT_STATUSES,
	CONTACT_TAG_MAX,
	CONTACT_TAGS_MAX,
	normalizeTags,
} from "./contact";

export const CONTACT_MESSAGES = {
	name: `Informe um nome com ${CONTACT_NAME_MIN} a ${CONTACT_NAME_MAX} caracteres.`,
	whatsapp: "Informe um WhatsApp válido com DDD (11 dígitos).",
	whatsappTaken: "Este WhatsApp já está cadastrado nesta loja.",
	tags: `Use até ${CONTACT_TAGS_MAX} tags com até ${CONTACT_TAG_MAX} caracteres cada.`,
	notes: `Use até ${CONTACT_NOTES_MAX} caracteres nas observações.`,
	store: "Selecione uma loja ativa.",
	unavailable: "Há contatos indisponíveis ou de outra empresa na seleção.",
} as const;

export const contactNameSchema = z
	.string()
	.trim()
	.min(CONTACT_NAME_MIN, CONTACT_MESSAGES.name)
	.max(CONTACT_NAME_MAX, CONTACT_MESSAGES.name);

// `overwrite` (not `transform`) keeps the schemas representable in OpenAPI.

/** Any typed format (`(48) 99912-3456`, `+55 48 …`) → 11 digits. */
export const whatsappSchema = z
	.string()
	.trim()
	.overwrite((value) => normalizeMobile(value) ?? value)
	.regex(/^[1-9]{2}9\d{8}$/, CONTACT_MESSAGES.whatsapp)
	.describe("Mobile with DDD; any mask, stored as 11 digits");

export const tagsSchema = z
	.array(z.string().trim().max(CONTACT_TAG_MAX, CONTACT_MESSAGES.tags))
	.overwrite((tags) => normalizeTags(tags))
	.max(CONTACT_TAGS_MAX, CONTACT_MESSAGES.tags);

export const notesSchema = z
	.string()
	.trim()
	.max(CONTACT_NOTES_MAX, CONTACT_MESSAGES.notes)
	.nullable()
	.overwrite((value) => value || null);

export const contactInputSchema = z
	.object({
		storeId: z.uuid({ message: CONTACT_MESSAGES.store }),
		name: contactNameSchema,
		whatsapp: whatsappSchema,
		consent: z.boolean().default(false),
		status: z.enum(CONTACT_STATUSES).default("active"),
		tags: tagsSchema.default([]),
		notes: notesSchema.default(null),
	})
	.meta({ id: "ContactInput" });

export const contactPatchSchema = z
	.object({
		name: contactNameSchema,
		whatsapp: whatsappSchema,
		consent: z.boolean(),
		status: z.enum(CONTACT_STATUSES),
		tags: tagsSchema,
		notes: notesSchema,
	})
	.partial()
	.meta({ id: "ContactPatch" });

export const contactStatusInputSchema = z
	.object({ status: z.enum(CONTACT_STATUSES) })
	.meta({ id: "ContactStatusInput" });

export const CONTACT_BULK_ACTIONS = [
	"inactivate",
	"delete",
	"add_to_list",
] as const;
export type ContactBulkAction = (typeof CONTACT_BULK_ACTIONS)[number];

export const CONTACT_BULK_MAX = 1000;

export const contactIdsSchema = z
	.array(z.uuid())
	.min(1, "Selecione ao menos um contato.")
	.max(CONTACT_BULK_MAX, `Selecione até ${CONTACT_BULK_MAX} contatos.`)
	.overwrite((ids) => [...new Set(ids)]);

export const contactBulkInputSchema = z
	.object({
		action: z.enum(CONTACT_BULK_ACTIONS),
		contactIds: contactIdsSchema,
		listId: z.uuid().optional(),
		newListName: z.string().trim().max(120).optional(),
	})
	.superRefine((input, ctx) => {
		if (input.action === "add_to_list" && !input.listId && !input.newListName) {
			ctx.addIssue({
				code: "custom",
				path: ["listId"],
				message:
					"Selecione uma lista existente ou informe o nome da nova lista.",
			});
		}
	})
	.meta({ id: "ContactBulkInput" });

export type ContactInput = z.input<typeof contactInputSchema>;
export type ContactPatchInput = z.input<typeof contactPatchSchema>;
export type ContactBulkInput = z.input<typeof contactBulkInputSchema>;
