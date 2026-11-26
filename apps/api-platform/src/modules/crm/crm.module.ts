import type { Auth } from "@offer-hub/auth";
import type { CrmModule } from "@offer-hub/crm/module";
import { Elysia } from "elysia";
import { contactsRoutes } from "./contacts/contacts.routes";
import { contactsTag } from "./contacts/contacts.tag";
import { contactListsRoutes } from "./lists/lists.routes";
import { contactListsTag } from "./lists/lists.tag";

export const crmTags = [contactsTag, contactListsTag];

/** Contatos and Listas: `/v1/contacts`, `/v1/contact-lists`. */
export function crmModule(deps: { auth: Auth; crm: CrmModule }) {
	return new Elysia({ name: "crm-module" })
		.use(contactsRoutes(deps))
		.use(contactListsRoutes(deps));
}
