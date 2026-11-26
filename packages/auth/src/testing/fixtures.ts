import { expect } from "bun:test";
import { API_KEY_CONFIG } from "../api-keys/api-key-config";
import { AuthError } from "../errors/auth-error";
import { createTestAuth } from "./create-test-auth";

export async function createOwnerFixture(slug = "acme") {
	const t = await createTestAuth();
	const owner = await t.signUp(`owner@${slug}.com`);
	const organizationId = (await t.createActiveOrganization(owner.headers, slug))
		.id;

	const issueOrgKey = (name = "ci") =>
		t.auth.api.createApiKey({
			body: {
				configId: API_KEY_CONFIG.org,
				organizationId,
				userId: owner.userId,
				name,
			},
		});

	async function joinAs(email: string, role: "admin" | "member") {
		const user = await t.signUp(email);
		await t.addMember(organizationId, user.userId, role);
		await t.auth.api.setActiveOrganization({
			body: { organizationId },
			headers: user.headers,
		});
		return user;
	}

	return { ...t, owner, organizationId, issueOrgKey, joinAs };
}

export type OwnerFixture = Awaited<ReturnType<typeof createOwnerFixture>>;

export async function expectAuthError(promise: Promise<unknown>, code: string) {
	const error = await promise.then(
		() => null,
		(e: unknown) => e,
	);
	expect(error).toBeInstanceOf(AuthError);
	expect((error as AuthError).code).toBe(code as AuthError["code"]);
	return error as AuthError;
}
