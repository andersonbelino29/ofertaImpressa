import type { Database } from "@offer-hub/db";
import { users } from "@offer-hub/db/schema/auth";
import { eq } from "drizzle-orm";
import type { MeUser } from "./me.schemas";

export function createMeRepository(db: Database) {
	return {
		async findUser(userId: string): Promise<MeUser | null> {
			const [row] = await db
				.select({
					id: users.id,
					name: users.name,
					email: users.email,
					image: users.image,
				})
				.from(users)
				.where(eq(users.id, userId))
				.limit(1);
			return row ?? null;
		},
	};
}

export type MeRepository = ReturnType<typeof createMeRepository>;
