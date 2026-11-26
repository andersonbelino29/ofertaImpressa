import type { Database } from "@offer-hub/db";
import { escapeLike, keyset } from "@offer-hub/db/pagination";
import { companies, stores } from "@offer-hub/db/schema/store-network";
import { DomainError } from "@offer-hub/kernel";
import {
	and,
	eq,
	getColumns,
	ilike,
	inArray,
	or,
	type SQL,
	sql,
} from "drizzle-orm";
import type { StoreFilter, StoreRepository, StoreSort } from "../../core/ports";
import type { StoreView } from "../../core/stores/store";
import { mapUniqueViolation, toStore } from "../mappers";

const SORT_COLUMNS = {
	name: stores.name,
	status: stores.status,
	createdAt: stores.createdAt,
} as const;

const SORT_VALUE: Record<StoreSort["field"], (s: StoreView) => string> = {
	name: (s) => s.name,
	status: (s) => s.status,
	createdAt: (s) => s.createdAt.toISOString(),
};

function filterOf(organizationId: string, filter: StoreFilter) {
	const search = filter.search?.trim();
	const like = search ? `%${escapeLike(search)}%` : "";
	const digits = search?.replace(/[^0-9A-Za-z]/g, "").toUpperCase();
	return and(
		eq(stores.organizationId, organizationId),
		search
			? or(
					ilike(stores.name, like),
					ilike(stores.legalName, like),
					ilike(stores.city, like),
					digits ? ilike(stores.cnpj, `%${escapeLike(digits)}%`) : undefined,
				)
			: undefined,
		filter.status?.length ? inArray(stores.status, filter.status) : undefined,
		filter.companyIds?.length
			? inArray(stores.companyId, filter.companyIds)
			: undefined,
	);
}

export function createStoreRepository(db: Database): StoreRepository {
	const select = (where: SQL | undefined) =>
		db
			.select({ ...getColumns(stores), companyName: companies.tradeName })
			.from(stores)
			.innerJoin(companies, eq(companies.id, stores.companyId))
			.where(where);

	const toView = (
		row: Awaited<ReturnType<typeof select>>[number],
	): StoreView => {
		const { companyName, ...store } = row;
		return { ...toStore(store), companyName };
	};

	return {
		async findById(organizationId, id) {
			const [row] = await select(
				and(eq(stores.organizationId, organizationId), eq(stores.id, id)),
			).limit(1);
			return row ? toView(row) : null;
		},

		async findByCnpj(organizationId, cnpj) {
			const [row] = await db
				.select()
				.from(stores)
				.where(
					and(eq(stores.organizationId, organizationId), eq(stores.cnpj, cnpj)),
				)
				.limit(1);
			return row ? toStore(row) : null;
		},

		async findManyByIds(organizationId, ids) {
			if (ids.length === 0) return [];
			const rows = await select(
				and(eq(stores.organizationId, organizationId), inArray(stores.id, ids)),
			);
			return rows.map(toView);
		},

		async slugsLike(organizationId, base) {
			const rows = await db
				.select({ slug: stores.slug })
				.from(stores)
				.where(
					and(
						eq(stores.organizationId, organizationId),
						or(
							eq(stores.slug, base),
							ilike(stores.slug, `${escapeLike(base)}-%`),
						),
					),
				);
			return rows.map((row) => row.slug);
		},

		async list(organizationId, filter, sort, page) {
			const k = keyset(
				sort,
				SORT_COLUMNS[sort.field],
				stores.id,
				page,
				sort.field === "createdAt" ? (value) => new Date(value) : undefined,
			);
			const rows = await select(and(filterOf(organizationId, filter), k.where))
				.orderBy(...k.orderBy)
				.limit(k.take);
			return k.result(rows.map(toView), SORT_VALUE[sort.field]);
		},

		async countByStatus(organizationId) {
			const rows = await db
				.select({ status: stores.status, count: sql<number>`count(*)::int` })
				.from(stores)
				.where(eq(stores.organizationId, organizationId))
				.groupBy(stores.status);
			const counts = { active: 0, inactive: 0 };
			for (const row of rows) counts[row.status] = Number(row.count);
			return counts;
		},

		async countByCompany(organizationId, companyId) {
			const [row] = await db
				.select({ count: sql<number>`count(*)::int` })
				.from(stores)
				.where(
					and(
						eq(stores.organizationId, organizationId),
						eq(stores.companyId, companyId),
					),
				);
			return Number(row?.count ?? 0);
		},

		async insert(store) {
			try {
				const [row] = await db.insert(stores).values(store).returning();
				return toStore(row as typeof stores.$inferSelect);
			} catch (error) {
				throw mapUniqueViolation(error);
			}
		},

		async update(organizationId, id, patch) {
			let row: typeof stores.$inferSelect | undefined;
			try {
				[row] = await db
					.update(stores)
					.set(patch)
					.where(
						and(eq(stores.organizationId, organizationId), eq(stores.id, id)),
					)
					.returning();
			} catch (error) {
				throw mapUniqueViolation(error);
			}
			if (!row) throw DomainError.notFound("store", id);
			return toStore(row);
		},

		async delete(organizationId, id) {
			await db
				.delete(stores)
				.where(
					and(eq(stores.organizationId, organizationId), eq(stores.id, id)),
				);
		},
	};
}
