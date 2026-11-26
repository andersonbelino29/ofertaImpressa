import type { Database } from "@offer-hub/db";
import { escapeLike, keyset } from "@offer-hub/db/pagination";
import { promotionItems, promotions } from "@offer-hub/db/schema/promotions";
import { DomainError } from "@offer-hub/kernel";
import {
	and,
	asc,
	eq,
	getColumns,
	gt,
	ilike,
	inArray,
	lt,
	lte,
	not,
	or,
	type SQL,
	sql,
} from "drizzle-orm";
import type {
	PromotionCounts,
	PromotionFilter,
	PromotionRepository,
	PromotionSort,
} from "../../core/ports";
import type {
	Promotion,
	PromotionStatus,
	PromotionWithItems,
} from "../../core/promotions/promotion";
import { toItemRows, toPromotion, toPromotionItem } from "../mappers";

const SORT_COLUMNS = {
	createdAt: promotions.createdAt,
	name: promotions.name,
	startsOn: promotions.startsOn,
} as const;

const SORT_VALUE: Record<PromotionSort["field"], (p: Promotion) => string> = {
	createdAt: (p) => p.createdAt.toISOString(),
	name: (p) => p.name,
	startsOn: (p) => p.startsOn,
};

/** SQL of a tab on `today` (same rule as `promotionStatus`). */
export function tabCondition(tab: PromotionStatus, today: string): SQL {
	if (tab === "pending") return eq(promotions.approval, "pending");
	if (tab === "active")
		return and(
			eq(promotions.approval, "approved"),
			eq(promotions.enabled, true),
			lte(promotions.startsOn, today),
			sql`${promotions.endsOn} >= ${today}`,
		) as SQL;
	if (tab === "scheduled")
		return and(
			eq(promotions.approval, "approved"),
			eq(promotions.enabled, true),
			gt(promotions.startsOn, today),
		) as SQL;
	return and(
		eq(promotions.approval, "approved"),
		or(not(promotions.enabled), lt(promotions.endsOn, today)),
	) as SQL;
}

function filterOf(
	organizationId: string,
	filter: PromotionFilter,
	today: string,
): SQL | undefined {
	const search = filter.search?.trim();
	return and(
		eq(promotions.organizationId, organizationId),
		filter.tab ? tabCondition(filter.tab, today) : undefined,
		filter.storeIds?.length
			? inArray(promotions.storeId, filter.storeIds)
			: undefined,
		search ? ilike(promotions.name, `%${escapeLike(search)}%`) : undefined,
	);
}

export function createPromotionRepository(db: Database): PromotionRepository {
	const itemsOf = async (organizationId: string, ids: string[]) => {
		if (ids.length === 0)
			return new Map<string, ReturnType<typeof toPromotionItem>[]>();
		const rows = await db
			.select()
			.from(promotionItems)
			.where(
				and(
					eq(promotionItems.organizationId, organizationId),
					inArray(promotionItems.promotionId, ids),
				),
			)
			.orderBy(asc(promotionItems.promotionId), asc(promotionItems.position));
		const byPromotion = new Map<string, ReturnType<typeof toPromotionItem>[]>();
		for (const row of rows) {
			const list = byPromotion.get(row.promotionId) ?? [];
			list.push(toPromotionItem(row));
			byPromotion.set(row.promotionId, list);
		}
		return byPromotion;
	};

	const withItems = async (
		organizationId: string,
		rows: (typeof promotions.$inferSelect)[],
	): Promise<PromotionWithItems[]> => {
		const items = await itemsOf(
			organizationId,
			rows.map((row) => row.id),
		);
		return rows.map((row) => ({
			...toPromotion(row),
			items: items.get(row.id) ?? [],
		}));
	};

	const byId = (organizationId: string, id: string) =>
		and(eq(promotions.organizationId, organizationId), eq(promotions.id, id));

	const replaceItems = async (
		organizationId: string,
		promotionId: string,
		items: PromotionWithItems["items"],
	) => {
		await db
			.delete(promotionItems)
			.where(
				and(
					eq(promotionItems.organizationId, organizationId),
					eq(promotionItems.promotionId, promotionId),
				),
			);
		if (items.length > 0)
			await db
				.insert(promotionItems)
				.values(toItemRows(organizationId, promotionId, items));
	};

	const findById: PromotionRepository["findById"] = async (
		organizationId,
		id,
	) => {
		const [row] = await db
			.select()
			.from(promotions)
			.where(byId(organizationId, id))
			.limit(1);
		if (!row) return null;
		const [promotion] = await withItems(organizationId, [row]);
		return promotion ?? null;
	};

	return {
		findById,

		async findInGroup(organizationId, groupId, storeId) {
			const [row] = await db
				.select()
				.from(promotions)
				.where(
					and(
						eq(promotions.organizationId, organizationId),
						eq(promotions.groupId, groupId),
						eq(promotions.storeId, storeId),
					),
				)
				.orderBy(asc(promotions.createdAt))
				.limit(1);
			return row ? toPromotion(row) : null;
		},

		async listByGroup(organizationId, groupId) {
			const rows = await db
				.select()
				.from(promotions)
				.where(
					and(
						eq(promotions.organizationId, organizationId),
						eq(promotions.groupId, groupId),
					),
				)
				.orderBy(asc(promotions.createdAt), asc(promotions.id));
			return withItems(organizationId, rows);
		},

		async findByExternalCode(organizationId, storeId, externalCode) {
			const [row] = await db
				.select()
				.from(promotions)
				.where(
					and(
						eq(promotions.organizationId, organizationId),
						eq(promotions.storeId, storeId),
						eq(promotions.externalCode, externalCode),
					),
				)
				.limit(1);
			if (!row) return null;
			const [promotion] = await withItems(organizationId, [row]);
			return promotion ?? null;
		},

		async list(organizationId, filter, today, sort, page) {
			const k = keyset(
				sort,
				SORT_COLUMNS[sort.field],
				promotions.id,
				page,
				sort.field === "createdAt" ? (value) => new Date(value) : undefined,
			);
			const itemCount = db
				.select({
					promotionId: promotionItems.promotionId,
					count: sql<number>`count(*)::int`.as("count"),
				})
				.from(promotionItems)
				.where(eq(promotionItems.organizationId, organizationId))
				.groupBy(promotionItems.promotionId)
				.as("item_count");
			const rows = await db
				.select({
					...getColumns(promotions),
					itemCount: sql<number>`coalesce(${itemCount.count}, 0)::int`,
				})
				.from(promotions)
				.leftJoin(itemCount, eq(itemCount.promotionId, promotions.id))
				.where(and(filterOf(organizationId, filter, today), k.where))
				.orderBy(...k.orderBy)
				.limit(k.take);
			return k.result(
				rows.map((row) => ({ ...toPromotion(row), itemCount: row.itemCount })),
				SORT_VALUE[sort.field],
			);
		},

		async counts(organizationId, today, storeIds) {
			const status = sql<PromotionStatus>`case
				when ${promotions.approval} = 'pending' then 'pending'
				when not ${promotions.enabled} or ${promotions.endsOn} < ${today} then 'inactive'
				when ${promotions.startsOn} > ${today} then 'scheduled'
				else 'active' end`;
			const rows = await db
				.select({
					status,
					promotions: sql<number>`count(distinct ${promotions.id})::int`,
					items: sql<number>`count(${promotionItems.id})::int`,
				})
				.from(promotions)
				.leftJoin(promotionItems, eq(promotionItems.promotionId, promotions.id))
				.where(
					and(
						eq(promotions.organizationId, organizationId),
						storeIds?.length
							? inArray(promotions.storeId, storeIds)
							: undefined,
					),
				)
				.groupBy(sql`1`);
			const counts: PromotionCounts = {
				pending: 0,
				active: 0,
				scheduled: 0,
				inactive: 0,
				activeItems: 0,
			};
			for (const row of rows) {
				counts[row.status] = row.promotions;
				if (row.status === "active") counts.activeItems = row.items;
			}
			return counts;
		},

		async activeOn(organizationId, storeIds, date) {
			if (storeIds.length === 0) return [];
			const rows = await db
				.select()
				.from(promotions)
				.where(
					and(
						eq(promotions.organizationId, organizationId),
						inArray(promotions.storeId, storeIds),
						tabCondition("active", date),
					),
				)
				.orderBy(asc(promotions.createdAt), asc(promotions.id));
			return withItems(organizationId, rows);
		},

		async countByStore(organizationId, storeId) {
			const [row] = await db
				.select({ count: sql<number>`count(*)::int` })
				.from(promotions)
				.where(
					and(
						eq(promotions.organizationId, organizationId),
						eq(promotions.storeId, storeId),
					),
				);
			return row?.count ?? 0;
		},

		async insert(promotion, items) {
			const [row] = await db.insert(promotions).values(promotion).returning();
			const created = row as typeof promotions.$inferSelect;
			await replaceItems(promotion.organizationId, created.id, items);
			return {
				...toPromotion(created),
				items: [...items].sort((a, b) => a.position - b.position),
			};
		},

		async update(organizationId, id, patch, items) {
			const [row] = await db
				.update(promotions)
				.set(patch)
				.where(byId(organizationId, id))
				.returning();
			if (!row) throw DomainError.notFound("promotion", id);
			if (items) await replaceItems(organizationId, id, items);
			return (await findById(organizationId, id)) as PromotionWithItems;
		},

		async delete(organizationId, id) {
			await db.delete(promotions).where(byId(organizationId, id));
		},
	};
}
