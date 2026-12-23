import type { Database } from "@offer-hub/db";
import { escapeLike, keyset } from "@offer-hub/db/pagination";
import { contacts } from "@offer-hub/db/schema/crm";
import { DomainError } from "@offer-hub/kernel";
import {
	and,
	asc,
	eq,
	gte,
	ilike,
	inArray,
	isNull,
	lt,
	lte,
	or,
	type SQL,
	sql,
} from "drizzle-orm";
import type { Contact } from "../../core/contacts/contact";
import type {
	ContactFilter,
	ContactRepository,
	ContactSort,
} from "../../core/ports";
import { mapUniqueViolation, toContact } from "../mappers";

const SORT_COLUMNS = {
	createdAt: contacts.createdAt,
	name: contacts.name,
} as const;

const SORT_VALUE: Record<ContactSort["field"], (c: Contact) => string> = {
	createdAt: (c) => c.createdAt.toISOString(),
	name: (c) => c.name,
};

const alive = (organizationId: string) =>
	and(eq(contacts.organizationId, organizationId), isNull(contacts.deletedAt));

const storesOf = (storeIds?: string[]) =>
	storeIds?.length ? inArray(contacts.storeId, storeIds) : undefined;

/** Correlated subquery: columns qualified by hand (Drizzle omits the table). */
const memberOf = (organizationId: string, listId: string) =>
	sql`exists (select 1 from "contact_list_members" m where m."list_id" = ${listId} and m."organization_id" = ${organizationId} and m."contact_id" = "contacts"."id")`;

function searchOf(search: string | undefined): SQL | undefined {
	const term = search?.trim();
	if (!term) return undefined;
	const like = `%${escapeLike(term)}%`;
	const digits = term.replace(/\D/g, "");
	return or(
		ilike(contacts.name, like),
		digits.length >= 2
			? sql`${contacts.whatsapp} like ${`%${digits}%`}`
			: undefined,
		sql`exists (select 1 from unnest(${contacts.tags}) as tag where tag ilike ${like})`,
	);
}

function tabOf(filter: ContactFilter): SQL | undefined {
	const since = filter.newSince ?? new Date(0);
	switch (filter.tab) {
		case "new":
			return gte(contacts.createdAt, since);
		case "active":
			return and(eq(contacts.status, "active"), lt(contacts.createdAt, since));
		case "inactive":
			return eq(contacts.status, "inactive");
		default:
			return undefined;
	}
}

function filterOf(organizationId: string, filter: ContactFilter) {
	return and(
		alive(organizationId),
		storesOf(filter.storeIds),
		searchOf(filter.search),
		tabOf(filter),
		filter.listId ? memberOf(organizationId, filter.listId) : undefined,
		filter.excludeListId
			? sql`not ${memberOf(organizationId, filter.excludeListId)}`
			: undefined,
	);
}

const count = (where?: SQL) =>
	where
		? sql<number>`(count(*) filter (where ${where}))::int`
		: sql<number>`count(*)::int`;

export function createContactRepository(db: Database): ContactRepository {
	const findOne = async (where: SQL | undefined, oldestFirst = false) => {
		const query = db.select().from(contacts).where(where);
		const [row] = await (oldestFirst
			? query.orderBy(contacts.createdAt, contacts.id)
			: query
		).limit(1);
		return row ? toContact(row) : null;
	};

	return {
		findById: (organizationId, id) =>
			findOne(and(alive(organizationId), eq(contacts.id, id))),

		findByWhatsapp: (organizationId, storeId, whatsapp) =>
			findOne(
				and(
					alive(organizationId),
					eq(contacts.storeId, storeId),
					eq(contacts.whatsapp, whatsapp),
				),
			),

		findAnyByWhatsapp: (organizationId, whatsapp) =>
			findOne(
				and(alive(organizationId), eq(contacts.whatsapp, whatsapp)),
				true,
			),

		async findManyByWhatsapp(organizationId, storeId, whatsapps) {
			if (whatsapps.length === 0) return [];
			const rows = await db
				.select()
				.from(contacts)
				.where(
					and(
						alive(organizationId),
						eq(contacts.storeId, storeId),
						inArray(contacts.whatsapp, whatsapps),
					),
				);
			return rows.map(toContact);
		},

		async findManyByIds(organizationId, ids) {
			if (ids.length === 0) return [];
			const rows = await db
				.select()
				.from(contacts)
				.where(and(alive(organizationId), inArray(contacts.id, ids)));
			return rows.map(toContact);
		},

		async list(organizationId, filter, sort, page) {
			const k = keyset(
				sort,
				SORT_COLUMNS[sort.field],
				contacts.id,
				page,
				sort.field === "createdAt" ? (value) => new Date(value) : undefined,
			);
			const rows = await db
				.select()
				.from(contacts)
				.where(and(filterOf(organizationId, filter), k.where))
				.orderBy(...k.orderBy)
				.limit(k.take);
			return k.result(rows.map(toContact), SORT_VALUE[sort.field]);
		},

		async counts(organizationId, query) {
			const isNew = gte(contacts.createdAt, query.newSince);
			const [row] = await db
				.select({
					total: count(),
					new72h: count(isNew),
					active: count(eq(contacts.status, "active")),
					consent: count(eq(contacts.consent, true)),
					inactive: count(eq(contacts.status, "inactive")),
					activeNotNew: count(
						and(
							eq(contacts.status, "active"),
							lt(contacts.createdAt, query.newSince),
						),
					),
				})
				.from(contacts)
				.where(and(alive(organizationId), storesOf(query.storeIds)));
			return (
				row ?? {
					total: 0,
					new72h: 0,
					active: 0,
					consent: 0,
					inactive: 0,
					activeNotNew: 0,
				}
			);
		},

		async audience(organizationId, query) {
			return db
				.select({
					id: contacts.id,
					storeId: contacts.storeId,
					name: contacts.name,
					whatsapp: contacts.whatsapp,
				})
				.from(contacts)
				.where(
					and(
						alive(organizationId),
						eq(contacts.status, "active"),
						eq(contacts.consent, true),
						query.storeId ? eq(contacts.storeId, query.storeId) : undefined,
						query.listId ? memberOf(organizationId, query.listId) : undefined,
					),
				)
				.orderBy(asc(contacts.name), asc(contacts.id));
		},

		async createdBetween(organizationId, query) {
			return db
				.select({
					id: contacts.id,
					storeId: contacts.storeId,
					source: contacts.source,
					createdAt: contacts.createdAt,
				})
				.from(contacts)
				.where(
					and(
						alive(organizationId),
						storesOf(query.storeIds),
						gte(contacts.createdAt, query.from),
						lte(contacts.createdAt, query.to),
					),
				)
				.orderBy(asc(contacts.createdAt), asc(contacts.id));
		},

		async countCreatedUntil(organizationId, query) {
			const [row] = await db
				.select({ total: count() })
				.from(contacts)
				.where(
					and(
						alive(organizationId),
						storesOf(query.storeIds),
						lte(contacts.createdAt, query.until),
					),
				);
			return row?.total ?? 0;
		},

		async countByStore(organizationId, storeId) {
			const [row] = await db
				.select({ total: count() })
				.from(contacts)
				.where(and(alive(organizationId), eq(contacts.storeId, storeId)));
			return row?.total ?? 0;
		},

		async insert(contact) {
			try {
				const [row] = await db.insert(contacts).values(contact).returning();
				return toContact(row as typeof contacts.$inferSelect);
			} catch (error) {
				throw mapUniqueViolation(error);
			}
		},

		async update(organizationId, id, patch) {
			let row: typeof contacts.$inferSelect | undefined;
			try {
				[row] = await db
					.update(contacts)
					.set(patch)
					.where(and(alive(organizationId), eq(contacts.id, id)))
					.returning();
			} catch (error) {
				throw mapUniqueViolation(error);
			}
			if (!row) throw DomainError.notFound("contact", id);
			return toContact(row);
		},

		async updateMany(organizationId, ids, patch) {
			if (ids.length === 0) return 0;
			const rows = await db
				.update(contacts)
				.set(patch)
				.where(and(alive(organizationId), inArray(contacts.id, ids)))
				.returning({ id: contacts.id });
			return rows.length;
		},
	};
}
