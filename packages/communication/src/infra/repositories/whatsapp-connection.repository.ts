import type { Database } from "@offer-hub/db";
import { whatsappConnections } from "@offer-hub/db/schema/communication";
import { eq } from "drizzle-orm";
import type { WhatsappConnectionRepository } from "../../core/ports";
import { toWhatsappConnection } from "../mappers";

export function createWhatsappConnectionRepository(
	db: Database,
): WhatsappConnectionRepository {
	return {
		async find(organizationId) {
			const [row] = await db
				.select()
				.from(whatsappConnections)
				.where(eq(whatsappConnections.organizationId, organizationId))
				.limit(1);
			return row ? toWhatsappConnection(row) : null;
		},

		async findByTokenHash(tokenHash) {
			const [row] = await db
				.select()
				.from(whatsappConnections)
				.where(eq(whatsappConnections.webhookTokenHash, tokenHash))
				.limit(1);
			return row ? toWhatsappConnection(row) : null;
		},

		async save(connection) {
			const { organizationId, createdAt: _createdAt, ...fields } = connection;
			const [row] = await db
				.insert(whatsappConnections)
				.values(connection)
				.onConflictDoUpdate({
					target: whatsappConnections.organizationId,
					set: fields,
				})
				.returning();
			return toWhatsappConnection(
				row as typeof whatsappConnections.$inferSelect,
			);
		},
	};
}
