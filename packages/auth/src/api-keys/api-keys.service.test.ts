import { afterAll, describe, expect, it } from "bun:test";
import { createTestAuth } from "../testing/create-test-auth";
import { apiKeyPermissions } from "./api-key-profiles";
import { createApiKeysService } from "./api-keys.service";

const t = await createTestAuth();
afterAll(() => t.close());

describe("ApiKeysService.issueOrganizationKey", () => {
	it("issues an org key with the profile's permissions", async () => {
		const owner = await t.signUp("owner@acme.com");
		const org = await t.createActiveOrganization(owner.headers, "acme");
		const created = await createApiKeysService(t.auth).issueOrganizationKey({
			organizationId: org.id,
			userId: owner.userId,
			body: { name: "ci", profile: "readonly" },
		});
		expect(created).toMatchObject({
			name: "ci",
			profile: "readonly",
			permissions: apiKeyPermissions("readonly"),
		});
		expect(created.key.startsWith("org_")).toBe(true);
	});
});
