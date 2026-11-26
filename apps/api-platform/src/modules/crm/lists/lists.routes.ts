import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	type ContactListView,
	contactListInputSchema,
	contactListMembersInputSchema,
	contactListPatchSchema,
} from "@offer-hub/crm";
import type { CrmModule } from "@offer-hub/crm/module";
import {
	authErrorResponses,
	created,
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
import {
	contactSchema,
	contactSort,
	idParamsSchema,
	toContactResponse,
} from "../contacts/contacts.schemas";
import {
	contactListListQuerySchema,
	contactListSchema,
	contactListSort,
	contactListsSummarySchema,
	memberListQuerySchema,
	memberParamsSchema,
	membersAddedSchema,
	toContactListResponse,
} from "./lists.schemas";
import { contactListsTag } from "./lists.tag";

const docs = (summary: string, description?: string) => ({
	tags: [contactListsTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

const describeList = (contactList: ContactListView) => ({
	listId: contactList.id,
	members: contactList.memberCount,
});

export function contactListsRoutes(deps: { auth: Auth; crm: CrmModule }) {
	const { lists, contacts } = deps.crm;
	return new Elysia({
		name: "contact-lists-routes",
		prefix: "/v1/contact-lists",
	})
		.use(authPlugin(deps.auth))
		.get(
			"",
			async ({ authContext, query }) => {
				const page = await lists.list(
					authContext.organizationId,
					{ search: query.search || undefined },
					contactListSort.parse(query.sort),
					{ limit: query.limit, cursor: query.cursor },
				);
				return list({
					items: page.items.map(toContactListResponse),
					page: {
						limit: query.limit,
						nextCursor: page.nextCursor,
						hasMore: page.nextCursor !== null,
					},
				});
			},
			{
				auth: { permission: "contact:read" },
				query: contactListListQuerySchema,
				response: {
					200: listEnvelope(contactListSchema),
					...inputErrorResponses,
				},
				detail: docs(
					"List send lists",
					"Not archived, with the number of members. `sort` is `name|createdAt:asc|desc`.",
				),
			},
		)
		.get(
			"/summary",
			async ({ authContext }) =>
				ok(await lists.summary(authContext.organizationId)),
			{
				auth: { permission: "contact:read" },
				response: {
					200: dataEnvelope(contactListsSummarySchema),
					...authErrorResponses,
				},
				detail: docs("Send list totals", "Number of open lists (Listas tab)."),
			},
		)
		.post(
			"",
			async ({ authContext, body }) =>
				created(
					toContactListResponse(
						await trackOperation(
							"contact_list.create",
							{ contacts: body.contactIds?.length ?? 0 },
							() => lists.create(authContext.organizationId, body),
							describeList,
						),
					),
				),
			{
				auth: { permission: "contact:create" },
				body: contactListInputSchema,
				response: {
					201: dataEnvelope(contactListSchema),
					...inputErrorResponses,
					...problemResponses(409),
				},
				detail: docs(
					"Create a send list",
					"Name unique among open lists (409 on `name`); optional first members (`contactIds`, 400 when one is unavailable). May be created empty.",
				),
			},
		)
		.get(
			"/:id",
			async ({ authContext, params }) =>
				ok(
					toContactListResponse(
						await lists.get(authContext.organizationId, params.id),
					),
				),
			{
				auth: { permission: "contact:read" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(contactListSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Get a send list"),
			},
		)
		.patch(
			"/:id",
			async ({ authContext, params, body }) =>
				ok(
					toContactListResponse(
						await trackOperation(
							"contact_list.update",
							{ listId: params.id },
							() => lists.update(authContext.organizationId, params.id, body),
							describeList,
						),
					),
				),
			{
				auth: { permission: "contact:update" },
				params: idParamsSchema,
				body: contactListPatchSchema,
				response: {
					200: dataEnvelope(contactListSchema),
					...inputErrorResponses,
					...problemResponses(404, 409),
				},
				detail: docs("Rename or describe a send list"),
			},
		)
		.delete(
			"/:id",
			async ({ authContext, params }) => {
				await trackOperation(
					"contact_list.archive",
					{ listId: params.id },
					() => lists.archive(authContext.organizationId, params.id),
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
					"Delete (archive) a send list",
					"The list disappears and its name is free again; contacts are not touched.",
				),
			},
		)
		.get(
			"/:id/members",
			async ({ authContext, params, query }) => {
				const page = await lists.members(
					authContext.organizationId,
					params.id,
					{ search: query.search || undefined, storeIds: query.storeId },
					contactSort.parse(query.sort),
					{ limit: query.limit, cursor: query.cursor },
				);
				return list({
					items: page.items.map((contact) =>
						toContactResponse(contact, contacts.isNew(contact)),
					),
					page: {
						limit: query.limit,
						nextCursor: page.nextCursor,
						hasMore: page.nextCursor !== null,
					},
				});
			},
			{
				auth: { permission: "contact:read" },
				params: idParamsSchema,
				query: memberListQuerySchema,
				response: {
					200: listEnvelope(contactSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"List members",
					"Contacts of the list (deleted ones hidden), same sort as the contacts list.",
				),
			},
		)
		.post(
			"/:id/members",
			async ({ authContext, params, body }) =>
				ok(
					await trackOperation(
						"contact_list.add_members",
						{ listId: params.id, contacts: body.contactIds.length },
						() => lists.addMembers(authContext.organizationId, params.id, body),
						(result) => ({ added: result.added }),
					),
				),
			{
				auth: { permission: "contact:update" },
				params: idParamsSchema,
				body: contactListMembersInputSchema,
				response: {
					200: dataEnvelope(membersAddedSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs(
					"Add members",
					"Contacts already in the list are ignored. Every id must be a contact of the organization (400 on `contactIds`).",
				),
			},
		)
		.delete(
			"/:id/members/:contactId",
			async ({ authContext, params }) => {
				await trackOperation(
					"contact_list.remove_member",
					{ listId: params.id, contactId: params.contactId },
					() =>
						lists.removeMember(
							authContext.organizationId,
							params.id,
							params.contactId,
						),
				);
				return noContent();
			},
			{
				auth: { permission: "contact:update" },
				params: memberParamsSchema,
				response: {
					...authErrorResponses,
					...problemResponses(400, 404),
				},
				detail: docs("Remove a member"),
			},
		);
}
