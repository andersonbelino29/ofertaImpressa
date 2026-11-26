import type { Database } from "@offer-hub/db";
import { erpProducts } from "@offer-hub/db/schema/promotions";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import type { ErpProduct } from "../../core/erp/erp-connection";
import type { ErpProductRepository } from "../../core/ports";

/** Rows per statement (Postgres caps bind parameters). */
const CHUNK = 500;

const chunks = <T>(values: readonly T[]) =>
	Array.from({ length: Math.ceil(values.length / CHUNK) }, (_, i) =>
		values.slice(i * CHUNK, (i + 1) * CHUNK),
	);

export function createErpProductRepository(db: Database): ErpProductRepository {
	return {
		async findFresh(organizationId, codes, since) {
			const found: ErpProduct[] = [];
			for (const part of chunks(codes)) {
				const rows = await db
					.select()
					.from(erpProducts)
					.where(
						and(
							eq(erpProducts.organizationId, organizationId),
							inArray(erpProducts.code, part),
							gte(erpProducts.fetchedAt, since),
						),
					);
				for (const row of rows)
					found.push({
						code: row.code,
						description: row.description,
						unit: row.unit,
						department: row.department,
						gtin: row.gtin,
					});
			}
			return found;
		},
		async upsertMany(organizationId, products, fetchedAt) {
			for (const part of chunks(products)) {
				await db
					.insert(erpProducts)
					.values(part.map((p) => ({ ...p, organizationId, fetchedAt })))
					.onConflictDoUpdate({
						target: [erpProducts.organizationId, erpProducts.code],
						set: {
							description: sql`excluded.description`,
							unit: sql`excluded.unit`,
							department: sql`excluded.department`,
							gtin: sql`excluded.gtin`,
							fetchedAt: sql`excluded.fetched_at`,
						},
					});
			}
		},
	};
}
