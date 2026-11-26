import {
	ANY_CREDENTIAL,
	type Auth,
	assertRequirement,
	authPlugin,
} from "@offer-hub/auth";
import {
	type Contact,
	contactBulkInputSchema,
	contactInputSchema,
	contactPatchSchema,
	contactStatusInputSchema,
} from "@offer-hub/crm";
import type { CrmModule } from "@offer-hub/crm/module";
import {
	authErrorResponses,
	created,
	csvResponse,
	dataEnvelope,
	inputErrorResponses,
	list,
	listEnvelope,
	noContent,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import { z } from "zod";
import {
	CONTACT_CSV_HEADER,
	contactBulkResultSchema,
	contactExportQuerySchema,
	contactFilterOf,
	contactImportBodySchema,
	contactImportResultSchema,
	contactListQuerySchema,
	contactListRefSchema,
	contactSchema,
	contactSort,
	contactsSummaryQuerySchema,
	contactsSummarySchema,
	idParamsSchema,
	toContactCsvRow,
	toContactResponse,
} from "./contacts.schemas";
import { contactsTag } from "./contacts.tag";

const docs = (summary: string, description?: string) => ({
	tags: [contactsTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

/** Ids and statuses only: never the name or the number. */
const describeContact = (contact: Contact) => ({
	contactId: contact.id,
	storeId: contact.storeId,
	contactStatus: contact.status,
	contactSource: contact.source,
});

export function contactsRoutes(deps: { auth: Auth; crm: CrmModule }) {
	const { contacts, imports } = deps.crm;
	const respond = (contact: Contact) =>
		toContactResponse(contact, contacts.isNew(contact));

	return new Elysia({ name: "contacts-routes", prefix: "/v1/contacts" })
		.use(authPlugin(deps.auth))
		.get(
			"",
			async ({ authContext, query }) => {
				const page = await contacts.list(
					authContext.organizationId,
					contactFilterOf(query),
					contactSort.parse(query.sort),
					{ limit: query.limit, cursor: query.cursor },
				);
				return list({
					items: page.items.map(respond),
					page: {
						limit: query.limit,
						nextCursor: page.nextCursor,
						hasMore: page.nextCursor !== null,
					},
				});
			},
			{
				auth: { permission: "contact:read" },
				query: contactListQuerySchema,
				response: {
					200: listEnvelope(contactSchema),
					...inputErrorResponses,
				},
				detail: docs(
					"List contacts",
					"Deleted contacts never appear. `tab` follows the screen (Todos, Novos 72 h, Ativos, Inativos); `storeId` takes comma-separated ids; `sort` is `createdAt|name:asc|desc`.",
				),
			},
		)
		.get(
			"/summary",
			async ({ authContext, query }) =>
				ok(
					await contacts.summary(authContext.organizationId, {
						storeIds: query.storeId,
					}),
				),
			{
				auth: { permission: "contact:read" },
				query: contactsSummaryQuerySchema,
				response: {
					200: dataEnvelope(contactsSummarySchema),
					...inputErrorResponses,
				},
				detail: docs(
					"Contact totals",
					"Cards (total, new in 72 h, active, consent, inactive) and the tab counts.",
				),
			},
		)
		.get(
			"/export.csv",
			({ authContext, query }) => {
				const rows = contacts.exportRows(
					authContext.organizationId,
					contactFilterOf(query),
					contactSort.parse(query.sort),
				);
				return csvResponse(
					"contatos.csv",
					CONTACT_CSV_HEADER,
					(async function* () {
						for await (const contact of rows) yield toContactCsvRow(contact);
					})(),
				);
			},
			{
				auth: { permission: "contact:read" },
				query: contactExportQuerySchema,
				response: inputErrorResponses,
				detail: {
					...docs(
						"Export contacts (CSV)",
						"Same filters and sort as the list, every page. UTF-8 with BOM, `;` separator, masked WhatsApp.",
					),
					responses: {
						200: {
							description: "CSV file",
							content: { "text/csv": { schema: { type: "string" } } },
						},
					},
				},
			},
		)
		.post(
			"",
			async ({ authContext, body }) =>
				created(
					respond(
						await trackOperation(
							"contact.create",
							{},
							() => contacts.create(authContext.organizationId, body),
							describeContact,
						),
					),
				),
			{
				auth: { permission: "contact:create" },
				body: contactInputSchema,
				response: {
					201: dataEnvelope(contactSchema),
					...inputErrorResponses,
					...problemResponses(409),
				},
				detail: docs(
					"Register a contact",
					"Manual registration (source `manual`) in an active store. The WhatsApp is unique per store: 409 on `whatsapp`.",
				),
			},
		)
		.post(
			"/bulk",
			async ({ authContext, body }) => {
				if (body.action === "delete")
					assertRequirement(authContext, { permission: "contact:delete" });
				return ok(
					await trackOperation(
						`contact.bulk_${body.action}`,
						{ contacts: body.contactIds.length },
						() => contacts.bulk(authContext.organizationId, body),
						(result) => ({ affected: result.affected, listId: result.listId }),
					),
				);
			},
			{
				auth: { permission: "contact:update" },
				body: contactBulkInputSchema,
				response: {
					200: dataEnvelope(contactBulkResultSchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs(
					"Bulk actions",
					"`inactivate`, `delete` (soft; needs `contact:delete`) or `add_to_list` (`listId`, or `newListName` to create the list). Every id must be a contact of the organization (400 on `contactIds`).",
				),
			},
		)
		.post(
			"/imports",
			async ({ authContext, body }) => {
				const file = {
					name: body.file.name,
					bytes: new Uint8Array(await body.file.arrayBuffer()),
				};
				return ok(
					await trackOperation(
						"contact.import",
						{ storeId: body.storeId, fileBytes: file.bytes.byteLength },
						() =>
							imports.import(
								authContext.organizationId,
								{ storeId: body.storeId },
								file,
							),
						(result) => ({
							imported: result.imported,
							updated: result.updated,
							skipped: result.skipped.length,
						}),
					),
				);
			},
			{
				auth: { permission: "contact:create" },
				body: contactImportBodySchema,
				response: {
					200: dataEnvelope(contactImportResultSchema),
					...inputErrorResponses,
				},
				detail: docs(
					"Import contacts from a spreadsheet",
					"Multipart `file` (.xlsx, .xls, .csv; columns NOME|Nome, WHATSAPP|TELEFONE, TAGS split by `, ; |`) and `storeId`. Numbers already in the store are updated (tags merged) instead of duplicated; new ones get source `import` and consent.",
				),
			},
		)
		.get(
			"/:id",
			async ({ authContext, params }) =>
				ok(respond(await contacts.get(authContext.organizationId, params.id))),
			{
				auth: { permission: "contact:read" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(contactSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Get a contact"),
			},
		)
		.get(
			"/:id/lists",
			async ({ authContext, params }) =>
				ok(await contacts.listsOf(authContext.organizationId, params.id)),
			{
				auth: { permission: "contact:read" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(z.array(contactListRefSchema)),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Lists of a contact", "Not archived lists, by name."),
			},
		)
		.patch(
			"/:id",
			async ({ authContext, params, body }) =>
				ok(
					respond(
						await trackOperation(
							"contact.update",
							{ contactId: params.id },
							() =>
								contacts.update(authContext.organizationId, params.id, body),
							describeContact,
						),
					),
				),
			{
				auth: { permission: "contact:update" },
				params: idParamsSchema,
				body: contactPatchSchema,
				response: {
					200: dataEnvelope(contactSchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs(
					"Update a contact",
					"Name, WhatsApp (409 on `whatsapp` when taken in the store), status, tags, notes, consent.",
				),
			},
		)
		.post(
			"/:id/status",
			async ({ authContext, params, body }) =>
				ok(
					respond(
						await trackOperation(
							"contact.change_status",
							{ contactId: params.id },
							() =>
								contacts.changeStatus(
									authContext.organizationId,
									params.id,
									body,
								),
							describeContact,
						),
					),
				),
			{
				auth: { permission: "contact:update" },
				params: idParamsSchema,
				body: contactStatusInputSchema,
				response: {
					200: dataEnvelope(contactSchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs(
					"Change the status",
					"`active` ↔ `inactive`; the same status is a 409 `invalid_transition`.",
				),
			},
		)
		.delete(
			"/:id",
			async ({ authContext, params }) => {
				await trackOperation("contact.delete", { contactId: params.id }, () =>
					contacts.delete(authContext.organizationId, params.id),
				);
				return noContent();
			},
			{
				auth: { permission: "contact:delete" },
				params: idParamsSchema,
				response: {
					...authErrorResponses,
					...problemResponses(400, 404),
				},
				detail: docs(
					"Delete a contact",
					"Soft delete: the contact disappears from lists, counts and audiences; its number can be registered again.",
				),
			},
		);
}
