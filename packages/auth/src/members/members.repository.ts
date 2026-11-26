import type { Database } from "@offer-hub/db";
import { members, users } from "@offer-hub/db/schema/auth";
import { and, asc, eq, gt, ilike, or } from "drizzle-orm";
import type { MemberCursor } from "./members.schemas";

export function createMembersRepository(db: Database) {
	return {
		async listByOrganization(
			organizationId: string,
			{
				after,
				take,
				search,
			}: { after?: MemberCursor; take: number; search?: string },
		) {
			const afterDate = after ? new Date(after[0]) : undefined;
			return db
				.select({
					id: members.id,
					role: members.role,
					createdAt: members.createdAt,
					user: { id: users.id, name: users.name, email: users.email },
				})
				.from(members)
				.innerJoin(users, eq(members.userId, users.id))
				.where(
					and(
						eq(members.organizationId, organizationId),
						search
							? or(
									ilike(users.name, `%${escapeLike(search)}%`),
									ilike(users.email, `%${escapeLike(search)}%`),
								)
							: undefined,
						after && afterDate
							? or(
									gt(members.createdAt, afterDate),
									and(
										eq(members.createdAt, afterDate),
										gt(members.id, after[1]),
									),
								)
							: undefined,
					),
				)
				.orderBy(asc(members.createdAt), asc(members.id))
				.limit(take);
		},
	};
}

/** `%` and `_` typed by the user match literally. */
function escapeLike(value: string) {
	return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export type MembersRepository = ReturnType<typeof createMembersRepository>;
