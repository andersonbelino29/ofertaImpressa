import { afterAll, describe, expect, it } from "bun:test";
import { sessions } from "@offer-hub/db/schema/auth";
import { eq } from "drizzle-orm";
import { resolveAuthContext } from "../context/resolve-auth-context";
import { createTestAuth } from "../testing/create-test-auth";
import { expectAuthError } from "../testing/fixtures";

const t = await createTestAuth();
afterAll(() => t.close());

describe("session storage", () => {
	it("serves sessions from secondary storage, not the session table", async () => {
		const user = await t.signUp("redis@example.com");
		await t.createActiveOrganization(user.headers, "redis-org");
		const rawToken = user.token.split(".")[0] ?? "";
		expect(await t.storage.get(rawToken)).not.toBeNull();

		await t.db.delete(sessions).where(eq(sessions.userId, user.userId));
		const ctx = await resolveAuthContext(t.auth, user.headers);
		expect(ctx.userId).toBe(user.userId);

		await t.storage.delete(rawToken);
		await expectAuthError(
			resolveAuthContext(t.auth, user.headers),
			"unauthenticated",
		);
	});
});
