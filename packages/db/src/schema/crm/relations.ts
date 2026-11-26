import { defineRelationsPart } from "drizzle-orm";

import { contactListMembers, contactLists } from "./contact-lists";
import { contacts } from "./contacts";

export const crmRelations = defineRelationsPart(
	{ contacts, contactLists, contactListMembers },
	(r) => ({
		contactLists: {
			members: r.many.contactListMembers({
				from: r.contactLists.id,
				to: r.contactListMembers.listId,
			}),
		},
		contactListMembers: {
			list: r.one.contactLists({
				from: r.contactListMembers.listId,
				to: r.contactLists.id,
			}),
			contact: r.one.contacts({
				from: r.contactListMembers.contactId,
				to: r.contacts.id,
			}),
		},
	}),
);
