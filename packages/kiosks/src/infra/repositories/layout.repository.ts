import type { Database } from "@offer-hub/db";
import { kioskLayouts } from "@offer-hub/db/schema/kiosks";
import { and, eq, isNull } from "drizzle-orm";
import type { LayoutRepository } from "../../core/ports";
import { toLayout } from "../mappers";

export function createLayoutRepository(db: Database): LayoutRepository {
	return {
		async find(organizationId, storeId, kioskId) {
			const [row] = await db
				.select()
				.from(kioskLayouts)
				.where(
					and(
						eq(kioskLayouts.organizationId, organizationId),
						eq(kioskLayouts.storeId, storeId),
						kioskId
							? eq(kioskLayouts.kioskId, kioskId)
							: isNull(kioskLayouts.kioskId),
					),
				)
				.limit(1);
			return row ? toLayout(row) : null;
		},

		async upsert(layout) {
			const [row] = await db
				.insert(kioskLayouts)
				.values(layout)
				.onConflictDoUpdate({
					target: [
						kioskLayouts.organizationId,
						kioskLayouts.storeId,
						kioskLayouts.kioskId,
					],
					set: {
						style: layout.style,
						title: layout.title,
						message: layout.message,
						buttonLabel: layout.buttonLabel,
						primaryColor: layout.primaryColor,
						secondaryColor: layout.secondaryColor,
						logoUrl: layout.logoUrl,
						updatedAt: layout.updatedAt,
					},
				})
				.returning();
			return toLayout(row as typeof kioskLayouts.$inferSelect);
		},
	};
}
