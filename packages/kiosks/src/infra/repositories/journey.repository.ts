import type { Database } from "@offer-hub/db";
import { kioskJourneys } from "@offer-hub/db/schema/kiosks";
import { DomainError } from "@offer-hub/kernel";
import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import type { JourneyRepository } from "../../core/ports";
import { mapUniqueViolation, toJourney } from "../mappers";

const byId = (organizationId: string, id: string) =>
	and(
		eq(kioskJourneys.organizationId, organizationId),
		eq(kioskJourneys.id, id),
	);

export function createJourneyRepository(db: Database): JourneyRepository {
	return {
		async findById(organizationId, id) {
			const [row] = await db
				.select()
				.from(kioskJourneys)
				.where(byId(organizationId, id))
				.limit(1);
			return row ? toJourney(row) : null;
		},

		async insert(journey) {
			try {
				const [row] = await db
					.insert(kioskJourneys)
					.values(journey)
					.returning();
				return toJourney(row as typeof kioskJourneys.$inferSelect);
			} catch (error) {
				throw mapUniqueViolation(error);
			}
		},

		async update(organizationId, id, patch) {
			const [row] = await db
				.update(kioskJourneys)
				.set(patch)
				.where(byId(organizationId, id))
				.returning();
			if (!row) throw DomainError.notFound("journey", id);
			return toJourney(row);
		},

		async facts(organizationId, query) {
			const rows = await db
				.select()
				.from(kioskJourneys)
				.where(
					and(
						eq(kioskJourneys.organizationId, organizationId),
						gte(kioskJourneys.requestedAt, query.from),
						lte(kioskJourneys.requestedAt, query.to),
						query.storeIds
							? inArray(kioskJourneys.storeId, query.storeIds)
							: undefined,
						query.origin ? eq(kioskJourneys.origin, query.origin) : undefined,
					),
				)
				.orderBy(asc(kioskJourneys.requestedAt), asc(kioskJourneys.id));
			return rows.map(toJourney);
		},

		async countByStore(organizationId, storeId) {
			const [row] = await db
				.select({ count: sql<number>`count(*)::int` })
				.from(kioskJourneys)
				.where(
					and(
						eq(kioskJourneys.organizationId, organizationId),
						eq(kioskJourneys.storeId, storeId),
					),
				);
			return row?.count ?? 0;
		},
	};
}
