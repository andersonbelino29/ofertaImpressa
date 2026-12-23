import type { Database } from "@offer-hub/db";
import { messages } from "@offer-hub/db/schema/communication";
import { and, desc, eq, max } from "drizzle-orm";
import type { MessageRepository } from "../../core/ports";
import { toMessage } from "../mappers";

/** Rows per INSERT when a campaign records its messages. */
const CHUNK = 500;

export function createMessageRepository(db: Database): MessageRepository {
	return {
		async insertMany(rows) {
			for (let i = 0; i < rows.length; i += CHUNK)
				await db.insert(messages).values(rows.slice(i, i + CHUNK));
			return rows.length;
		},

		async insert(message) {
			const [row] = await db.insert(messages).values(message).returning();
			return toMessage(row as typeof messages.$inferSelect);
		},

		async listByContact(organizationId, contactId, limit) {
			const rows = await db
				.select()
				.from(messages)
				.where(
					and(
						eq(messages.organizationId, organizationId),
						eq(messages.contactId, contactId),
					),
				)
				.orderBy(desc(messages.createdAt), desc(messages.id))
				.limit(limit);
			return rows.map(toMessage).reverse();
		},

		async findByExternalId(organizationId, externalId) {
			const [row] = await db
				.select()
				.from(messages)
				.where(
					and(
						eq(messages.organizationId, organizationId),
						eq(messages.externalId, externalId),
					),
				)
				.limit(1);
			return row ? toMessage(row) : null;
		},

		async updateStatus(organizationId, id, status) {
			const [row] = await db
				.update(messages)
				.set({ status })
				.where(
					and(eq(messages.organizationId, organizationId), eq(messages.id, id)),
				)
				.returning();
			return row ? toMessage(row) : null;
		},

		async lastInboundAt(organizationId, contactId) {
			const [row] = await db
				.select({ at: max(messages.createdAt) })
				.from(messages)
				.where(
					and(
						eq(messages.organizationId, organizationId),
						eq(messages.contactId, contactId),
						eq(messages.direction, "inbound"),
					),
				);
			return row?.at ?? null;
		},
	};
}
