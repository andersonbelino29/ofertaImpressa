import { CONTACT_LIST_SORT_FIELDS, type ContactListView } from "@offer-hub/crm";
import {
	csvUuidQuery,
	pageQuerySchema,
	sortQuery,
	textQuery,
} from "@offer-hub/http";
import { z } from "zod";
import { contactSort } from "../contacts/contacts.schemas";

export const contactListSort = sortQuery(CONTACT_LIST_SORT_FIELDS, "name:asc");

export const contactListListQuerySchema = pageQuerySchema.extend({
	search: textQuery().describe("Name (contains, case-insensitive)"),
	sort: contactListSort.schema,
});

export const memberListQuerySchema = pageQuerySchema.extend({
	search: textQuery().describe("Name, WhatsApp digits or tag"),
	storeId: csvUuidQuery,
	sort: contactSort.schema,
});

export const memberParamsSchema = z.object({
	id: z.uuid(),
	contactId: z.uuid(),
});

export const contactListSchema = z
	.object({
		id: z.uuid(),
		name: z.string(),
		description: z.string().nullable(),
		memberCount: z
			.number()
			.int()
			.describe("Members that are not deleted contacts"),
		createdAt: z.iso.datetime(),
		updatedAt: z.iso.datetime(),
	})
	.meta({ id: "ContactList" });

export type ContactListResponse = z.infer<typeof contactListSchema>;

export function toContactListResponse(
	list: ContactListView,
): ContactListResponse {
	return {
		id: list.id,
		name: list.name,
		description: list.description,
		memberCount: list.memberCount,
		createdAt: list.createdAt.toISOString(),
		updatedAt: list.updatedAt.toISOString(),
	};
}

export const contactListsSummarySchema = z
	.object({ total: z.number().int() })
	.meta({ id: "ContactListsSummary" });

export const membersAddedSchema = z
	.object({
		added: z.number().int().describe("New members (already in: ignored)"),
	})
	.meta({ id: "ContactListMembersAdded" });
