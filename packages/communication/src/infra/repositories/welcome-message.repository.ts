import type { Database } from "@offer-hub/db";
import { welcomeMessages } from "@offer-hub/db/schema/communication";
import { and, eq } from "drizzle-orm";
import type { WelcomeMessageRepository } from "../../core/ports";
import { toWelcome } from "../mappers";

export function createWelcomeMessageRepository(
	db: Database,
): WelcomeMessageRepository {
	return {
		async find(organizationId, storeId) {
			const [row] = await db
				.select()
				.from(welcomeMessages)
				.where(
					and(
						eq(welcomeMessages.organizationId, organizationId),
						eq(welcomeMessages.storeId, storeId),
					),
				)
				.limit(1);
			return row ? toWelcome(row) : null;
		},

		async save(message) {
			const [row] = await db
				.insert(welcomeMessages)
				.values(message)
				.onConflictDoUpdate({
					target: [welcomeMessages.organizationId, welcomeMessages.storeId],
					set: { body: message.body, updatedAt: message.updatedAt },
				})
				.returning();
			return toWelcome(row as typeof welcomeMessages.$inferSelect);
		},
	};
}
