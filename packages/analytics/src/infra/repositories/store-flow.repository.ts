import type { Database } from "@offer-hub/db";
import { storeDailyFlows } from "@offer-hub/db/schema/analytics";
import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import type { StoreFlowRepository } from "../../core/ports";
import type { StoreDailyFlow } from "../../core/store-flow/store-flow";

type Row = typeof storeDailyFlows.$inferSelect;

export function toStoreDailyFlow(row: Row): StoreDailyFlow {
	return {
		organizationId: row.organizationId,
		storeId: row.storeId,
		day: row.day,
		coupons: row.coupons,
		updatedBy: row.updatedBy,
		updatedAt: row.updatedAt,
	};
}

export function createStoreFlowRepository(db: Database): StoreFlowRepository {
	return {
		async find(organizationId, storeId, day) {
			const [row] = await db
				.select()
				.from(storeDailyFlows)
				.where(
					and(
						eq(storeDailyFlows.organizationId, organizationId),
						eq(storeDailyFlows.storeId, storeId),
						eq(storeDailyFlows.day, day),
					),
				);
			return row ? toStoreDailyFlow(row) : null;
		},

		async upsert(flow) {
			const [row] = await db
				.insert(storeDailyFlows)
				.values(flow)
				.onConflictDoUpdate({
					target: [
						storeDailyFlows.organizationId,
						storeDailyFlows.storeId,
						storeDailyFlows.day,
					],
					set: {
						coupons: flow.coupons,
						updatedBy: flow.updatedBy,
						updatedAt: flow.updatedAt,
					},
				})
				.returning();
			return toStoreDailyFlow(row as Row);
		},

		async listRange(organizationId, query) {
			if (query.storeIds?.length === 0) return [];
			const rows = await db
				.select()
				.from(storeDailyFlows)
				.where(
					and(
						eq(storeDailyFlows.organizationId, organizationId),
						query.storeIds
							? inArray(storeDailyFlows.storeId, query.storeIds)
							: undefined,
						gte(storeDailyFlows.day, query.from),
						lte(storeDailyFlows.day, query.to),
					),
				)
				.orderBy(asc(storeDailyFlows.day), asc(storeDailyFlows.storeId));
			return rows.map(toStoreDailyFlow);
		},
	};
}
