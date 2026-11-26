import { afterAll, describe, expect, it } from "bun:test";
import { sessions } from "@offer-hub/db/schema/auth";
import { eq } from "drizzle-orm";
import { can, permissionsOf } from "../access/permissions";
import { createOwnerFixture, expectAuthError } from "../testing/fixtures";
import { resolveAuthContext } from "./resolve-auth-context";

const f = await createOwnerFixture();
afterAll(() => f.close());

describe("resolveAuthContext (sessions)", () => {
	it("rejects requests without credentials", async () => {
		const error = await expectAuthError(
			resolveAuthContext(f.auth, new Headers()),
			"unauthenticated",
		);
		expect(error.status).toBe(401);
	});

	it("requires an active organization after sign-up", async () => {
		const fresh = await f.signUp("fresh@example.com");
		const error = await expectAuthError(
			resolveAuthContext(f.auth, fresh.headers),
			"no_active_organization",
		);
		expect(error.status).toBe(403);
	});

	it("resolves the owner with full permissions after create + set-active", async () => {
		const ctx = await resolveAuthContext(f.auth, f.owner.headers);
		expect(ctx).toMatchObject({
			kind: "user",
			userId: f.owner.userId,
			organizationId: f.organizationId,
			role: "owner",
		});
		expect(ctx.permissions).toEqual(permissionsOf("owner"));
		expect(can(ctx, "apiKey:create", "member:read")).toBe(true);
	});

	it("rejects a session pointing at an organization the user is not in", async () => {
		const outsider = await f.signUp("outsider@example.com");
		await f.createActiveOrganization(outsider.headers, "outsider-org");
		await f.db
			.update(sessions)
			.set({ activeOrganizationId: f.organizationId })
			.where(eq(sessions.userId, outsider.userId));
		await f.storage.delete(outsider.token.split(".")[0] ?? "");
		await expectAuthError(
			resolveAuthContext(f.auth, outsider.headers),
			"not_a_member",
		);
	});

	it("gives the member role read access but not apiKey:create", async () => {
		const member = await f.joinAs("member@example.com", "member");
		const ctx = await resolveAuthContext(f.auth, member.headers);
		expect(ctx.role).toBe("member");
		expect(can(ctx, "member:read")).toBe(true);
		expect(can(ctx, "apiKey:create")).toBe(false);
	});
});

describe("ids", () => {
	it("Better Auth rows use UUID v7 primary keys", async () => {
		const uuidV7 =
			/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
		const ctx = await resolveAuthContext(f.auth, f.owner.headers);
		expect(ctx.userId).toMatch(uuidV7);
		expect(ctx.organizationId).toMatch(uuidV7);
	});
});
