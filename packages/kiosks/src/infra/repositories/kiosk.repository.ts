import type { Database } from "@offer-hub/db";
import { escapeLike, keyset } from "@offer-hub/db/pagination";
import { kiosks } from "@offer-hub/db/schema/kiosks";
import { DomainError } from "@offer-hub/kernel";
import { and, asc, eq, ilike, inArray, type SQL, sql } from "drizzle-orm";
import type { Kiosk } from "../../core/kiosks/kiosk";
import type { KioskFilter, KioskRepository, KioskSort } from "../../core/ports";
import { mapUniqueViolation, toKiosk } from "../mappers";

const SORT_COLUMNS = {
	name: kiosks.name,
	createdAt: kiosks.createdAt,
	status: kiosks.status,
} as const;

const SORT_VALUE: Record<KioskSort["field"], (k: Kiosk) => string> = {
	name: (k) => k.name,
	createdAt: (k) => k.createdAt.toISOString(),
	status: (k) => k.status,
};

function filterOf(
	organizationId: string,
	filter: KioskFilter,
): SQL | undefined {
	const search = filter.search?.trim();
	return and(
		eq(kiosks.organizationId, organizationId),
		search ? ilike(kiosks.name, `%${escapeLike(search)}%`) : undefined,
		filter.status?.length ? inArray(kiosks.status, filter.status) : undefined,
		filter.storeIds?.length
			? inArray(kiosks.storeId, filter.storeIds)
			: undefined,
	);
}

const byId = (organizationId: string, id: string) =>
	and(eq(kiosks.organizationId, organizationId), eq(kiosks.id, id));

export function createKioskRepository(db: Database): KioskRepository {
	return {
		async findById(organizationId, id) {
			const [row] = await db
				.select()
				.from(kiosks)
				.where(byId(organizationId, id))
				.limit(1);
			return row ? toKiosk(row) : null;
		},

		async codeExists(code) {
			const [row] = await db
				.select({ id: kiosks.id })
				.from(kiosks)
				.where(eq(kiosks.code, code))
				.limit(1);
			return row !== undefined;
		},

		async list(organizationId, filter, sort, page) {
			const k = keyset(
				sort,
				SORT_COLUMNS[sort.field],
				kiosks.id,
				page,
				sort.field === "createdAt" ? (value) => new Date(value) : undefined,
			);
			const rows = await db
				.select()
				.from(kiosks)
				.where(and(filterOf(organizationId, filter), k.where))
				.orderBy(...k.orderBy)
				.limit(k.take);
			return k.result(rows.map(toKiosk), SORT_VALUE[sort.field]);
		},

		async listAll(organizationId, storeIds) {
			const rows = await db
				.select()
				.from(kiosks)
				.where(
					and(
						eq(kiosks.organizationId, organizationId),
						storeIds ? inArray(kiosks.storeId, storeIds) : undefined,
					),
				)
				.orderBy(asc(kiosks.name), asc(kiosks.id));
			return rows.map(toKiosk);
		},

		async countByStatus(organizationId) {
			const rows = await db
				.select({ status: kiosks.status, count: sql<number>`count(*)::int` })
				.from(kiosks)
				.where(eq(kiosks.organizationId, organizationId))
				.groupBy(kiosks.status);
			const counts = { pending_activation: 0, active: 0, inactive: 0 };
			for (const row of rows) counts[row.status] = row.count;
			return counts;
		},

		async countByStore(organizationId, storeId) {
			const [row] = await db
				.select({ count: sql<number>`count(*)::int` })
				.from(kiosks)
				.where(
					and(
						eq(kiosks.organizationId, organizationId),
						eq(kiosks.storeId, storeId),
					),
				);
			return row?.count ?? 0;
		},

		async insert(kiosk) {
			try {
				const [row] = await db.insert(kiosks).values(kiosk).returning();
				return toKiosk(row as typeof kiosks.$inferSelect);
			} catch (error) {
				throw mapUniqueViolation(error);
			}
		},

		async update(organizationId, id, patch) {
			let row: typeof kiosks.$inferSelect | undefined;
			try {
				[row] = await db
					.update(kiosks)
					.set(patch)
					.where(byId(organizationId, id))
					.returning();
			} catch (error) {
				throw mapUniqueViolation(error);
			}
			if (!row) throw DomainError.notFound("kiosk", id);
			return toKiosk(row);
		},

		async delete(organizationId, id) {
			await db.delete(kiosks).where(byId(organizationId, id));
		},
	};
}
