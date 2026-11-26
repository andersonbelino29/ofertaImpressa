import { afterAll, describe, expect, it } from "bun:test";
import { createTestAuth } from "@offer-hub/auth/testing";
import { createBetterAuthDocument } from "./better-auth-document";
import { BETTER_AUTH_TAGS, tagForAuthPath } from "./better-auth-tags";

const t = await createTestAuth();
afterAll(() => t.close());

describe("Better Auth document", () => {
	it("groups Better Auth paths by area", () => {
		const cases: [string, string][] = [
			["/sign-up/email", "Authentication"],
			["/sign-out", "Authentication"],
			["/get-session", "Sessions"],
			["/revoke-other-sessions", "Sessions"],
			["/request-password-reset", "Password"],
			["/update-user", "Account"],
			["/organization/create", "Organizations"],
			["/organization/list-members", "Members"],
			["/organization/update-member-role", "Members"],
			["/organization/accept-invitation", "Invitations"],
			["/api-key/create", "API Keys"],
			["/ok", "Status"],
		];
		for (const [path, tag] of cases)
			expect(tagForAuthPath(path).name).toBe(tag);
	});

	it("prefixes paths with the mount point and uses only known tags", async () => {
		const { paths } = await createBetterAuthDocument(t.auth);
		const known = new Set(
			Object.values(BETTER_AUTH_TAGS).map((tag) => tag.name),
		);
		expect(Object.keys(paths).every((p) => p.startsWith("/api/auth/"))).toBe(
			true,
		);
		for (const operations of Object.values(paths)) {
			for (const op of Object.values(operations) as { tags: string[] }[]) {
				expect(known.has(op.tags[0] ?? "")).toBe(true);
			}
		}
	});
});
