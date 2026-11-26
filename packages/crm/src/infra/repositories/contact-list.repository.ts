import type { Database } from "@offer-hub/db";
import { escapeLike, keyset } from "@offer-hub/db/pagination";
import { contactListMembers, contactLists } from "@offer-hub/db/schema/crm";
import { DomainError } from "@offer-hub/kernel";
import {
	and,
	asc,
	eq,
	getColumns,
	ilike,
	isNull,
	type SQL,
	sql,
} from "drizzle-orm";
import type { ContactListView } from "../../core/lists/contact-list";
import type { ContactListRepository, ContactListSort } from "../../core/ports";
import { mapUniqueViolation, toContactList } from "../mappers";

const SORT_COLUMNS = {
	name: contactLists.name,
	createdAt: contactLists.createdAt,
} as const;

const SORT_VALUE: Record<
	ContactListSort["field"],
	(l: ContactListView) => string
> = {
	name: (l) => l.name,
	createdAt: (l) => l.createdAt.toISOString(),
};

const open = (organizationId: string) =>
	and(
		eq(contactLists.organizationId, organizationId),
		isNull(contactLists.archivedAt),
	);

/** Members that are not deleted contacts (columns qualified: correlated subquery). */
const memberCount = sql<number>`(
	select count(*)::int from "contact_list_members" m
	inner join "contacts" c on c."id" = m."contact_id"
	where m."list_id" = "contact_lists"."id" and c."deleted_at" is null
)`;

export function createContactListRepository(
	db: Database,
): ContactListRepository {
	const selectView = () =>
		db.select({ ...getColumns(contactLists), memberCount }).from(contactLists);

	return {
		async findById(organizationId, id) {
			const [row] = await selectView()
				.where(and(open(organizationId), eq(contactLists.id, id)))
				.limit(1);
			return row
				? { ...toContactList(row), memberCount: row.memberCount }
				: null;
		},

		async findByName(organizationId, name) {
			const [row] = await db
				.select()
				.from(contactLists)
				.where(
					and(
						open(organizationId),
						sql`lower(${contactLists.name}) = lower(${name})`,
					),
				)
				.limit(1);
			return row ? toContactList(row) : null;
		},

		async list(organizationId, filter, sort, page) {
			const search = filter.search?.trim();
			const k = keyset(
				sort,
				SORT_COLUMNS[sort.field],
				contactLists.id,
				page,
				sort.field === "createdAt" ? (value) => new Date(value) : undefined,
			);
			const rows = await selectView()
				.where(
					and(
						open(organizationId),
						search
							? ilike(contactLists.name, `%${escapeLike(search)}%`)
							: undefined,
						k.where,
					),
				)
				.orderBy(...k.orderBy)
				.limit(k.take);
			return k.result(
				rows.map((row) => ({
					...toContactList(row),
					memberCount: row.memberCount,
				})),
				SORT_VALUE[sort.field],
			);
		},

		async countActive(organizationId) {
			const [row] = await db
				.select({ total: sql<number>`count(*)::int` })
				.from(contactLists)
				.where(open(organizationId));
			return row?.total ?? 0;
		},

		async listsOfContact(organizationId, contactId) {
			return db
				.select({ id: contactLists.id, name: contactLists.name })
				.from(contactListMembers)
				.innerJoin(contactLists, eq(contactLists.id, contactListMembers.listId))
				.where(
					and(
						open(organizationId),
						eq(contactListMembers.organizationId, organizationId),
						eq(contactListMembers.contactId, contactId),
					),
				)
				.orderBy(asc(contactLists.name), asc(contactLists.id));
		},

		async insert(list) {
			try {
				const [row] = await db.insert(contactLists).values(list).returning();
				return toContactList(row as typeof contactLists.$inferSelect);
			} catch (error) {
				throw mapUniqueViolation(error);
			}
		},

		async update(organizationId, id, patch) {
			let row: typeof contactLists.$inferSelect | undefined;
			try {
				[row] = await db
					.update(contactLists)
					.set(patch)
					.where(and(open(organizationId), eq(contactLists.id, id)))
					.returning();
			} catch (error) {
				throw mapUniqueViolation(error);
			}
			if (!row) throw DomainError.notFound("contact_list", id);
			return toContactList(row);
		},

		async addMembers(organizationId, listId, contactIds, at) {
			if (contactIds.length === 0) return 0;
			const rows = await db
				.insert(contactListMembers)
				.values(
					contactIds.map((contactId) => ({
						listId,
						contactId,
						organizationId,
						addedAt: at,
					})),
				)
				.onConflictDoNothing()
				.returning({ contactId: contactListMembers.contactId });
			return rows.length;
		},

		async removeMember(organizationId, listId, contactId) {
			const where: SQL | undefined = and(
				eq(contactListMembers.organizationId, organizationId),
				eq(contactListMembers.listId, listId),
				eq(contactListMembers.contactId, contactId),
			);
			const rows = await db
				.delete(contactListMembers)
				.where(where)
				.returning({ contactId: contactListMembers.contactId });
			return rows.length > 0;
		},
	};
}
