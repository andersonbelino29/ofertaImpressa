import {
	decodeCursor,
	inputErrorResponses,
	list,
	listEnvelope,
	paginate,
} from "@offer-hub/http";
import { Elysia } from "elysia";
import { authPlugin } from "../elysia/auth-plugin";
import { ANY_CREDENTIAL } from "../openapi/security";
import type { Auth } from "../server/create-auth";
import type { MembersRepository } from "./members.repository";
import {
	memberCursorSchema,
	memberSchema,
	membersQuerySchema,
} from "./members.schemas";
import { membersTag } from "./members.tag";

export function membersRoutes(deps: {
	auth: Auth;
	members: MembersRepository;
}) {
	return new Elysia({ name: "members-routes" }).use(authPlugin(deps.auth)).get(
		"/members",
		async ({ authContext, query }) => {
			const rows = await deps.members.listByOrganization(
				authContext.organizationId,
				{
					after: query.cursor
						? decodeCursor(query.cursor, memberCursorSchema)
						: undefined,
					take: query.limit + 1,
					search: query.search || undefined,
				},
			);
			const { items, page } = paginate(rows, query.limit, (row) => [
				row.createdAt.toISOString(),
				row.id,
			]);
			return list({
				page,
				items: items.map((row) => ({
					...row,
					createdAt: row.createdAt.toISOString(),
				})),
			});
		},
		{
			auth: { permission: "member:read" },
			query: membersQuerySchema,
			response: { 200: listEnvelope(memberSchema), ...inputErrorResponses },
			detail: {
				tags: [membersTag.name],
				summary: "List members",
				description:
					"Members of the active organization, oldest first (cursor pagination). `search` filters by name or e-mail.",
				security: ANY_CREDENTIAL,
			},
		},
	);
}
