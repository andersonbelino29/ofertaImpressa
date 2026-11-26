import type { Database } from "@offer-hub/db";
import { erpConnections } from "@offer-hub/db/schema/promotions";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import {
	ERP_PROVIDER,
	type StoredErpConnection,
} from "../../core/erp/erp-connection";
import type { ErpConnectionRepository } from "../../core/ports";

type Row = typeof erpConnections.$inferSelect;

const toConnection = (row: Row): StoredErpConnection => ({
	organizationId: row.organizationId,
	provider: ERP_PROVIDER,
	baseUrl: row.baseUrl,
	username: row.username,
	passwordCipher: row.passwordCipher,
	partnerKey: row.partnerKey,
	enabled: row.enabled,
	storeCodes: row.storeCodes.map((s) => ({ storeId: s.storeId, code: s.code })),
	syncRequestedAt: row.syncRequestedAt,
	createdAt: row.createdAt,
	updatedAt: row.updatedAt,
});

export function createErpConnectionRepository(
	db: Database,
): ErpConnectionRepository {
	return {
		async find(organizationId) {
			const [row] = await db
				.select()
				.from(erpConnections)
				.where(eq(erpConnections.organizationId, organizationId))
				.limit(1);
			return row ? toConnection(row) : null;
		},
		async save(connection) {
			const values = {
				organizationId: connection.organizationId,
				provider: connection.provider,
				baseUrl: connection.baseUrl,
				username: connection.username,
				passwordCipher: connection.passwordCipher,
				partnerKey: connection.partnerKey,
				enabled: connection.enabled,
				storeCodes: connection.storeCodes,
				syncRequestedAt: connection.syncRequestedAt,
				createdAt: connection.createdAt,
				updatedAt: connection.updatedAt,
			};
			const { organizationId: _, createdAt: __, ...changes } = values;
			const [row] = await db
				.insert(erpConnections)
				.values(values)
				.onConflictDoUpdate({
					target: erpConnections.organizationId,
					set: changes,
				})
				.returning();
			return toConnection(row as Row);
		},
		async listReady() {
			const rows = await db
				.select()
				.from(erpConnections)
				.where(
					and(
						eq(erpConnections.enabled, true),
						sql`jsonb_array_length(${erpConnections.storeCodes}) > 0`,
					),
				);
			return rows.map(toConnection);
		},
		async clearSyncRequest(organizationId) {
			await db
				.update(erpConnections)
				.set({ syncRequestedAt: null })
				.where(
					and(
						eq(erpConnections.organizationId, organizationId),
						isNotNull(erpConnections.syncRequestedAt),
					),
				);
		},
	};
}
