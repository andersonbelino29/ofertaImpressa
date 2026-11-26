import { afterAll, describe, expect, it } from "bun:test";
import { resolveAuthContext } from "../context/resolve-auth-context";
import { createOwnerFixture, expectAuthError } from "../testing/fixtures";
import {
	API_KEY_CONFIG,
	API_KEY_HEADER,
	configIdFromKey,
} from "./api-key-config";
import { apiKeyPermissions } from "./api-key-profiles";

const f = await createOwnerFixture();
afterAll(() => f.close());

const withKey = (key: string) => new Headers({ [API_KEY_HEADER]: key });

describe("organization API keys", () => {
	it("resolve to the owning organization with the key's permissions", async () => {
		const created = await f.issueOrgKey();
		expect(created.key.startsWith("org_")).toBe(true);

		const ctx = await resolveAuthContext(f.auth, withKey(created.key));
		expect(ctx).toMatchObject({
			kind: "apiKey",
			apiKeyId: created.id,
			organizationId: f.organizationId,
		});
		expect(ctx.userId).toBeUndefined();
		expect(ctx.permissions).toEqual(apiKeyPermissions("readonly"));
	});

	it("rejects disabled keys", async () => {
		const created = await f.issueOrgKey("disabled");
		await f.auth.api.updateApiKey({
			body: {
				configId: API_KEY_CONFIG.org,
				keyId: created.id,
				userId: f.owner.userId,
				enabled: false,
			},
		});
		await expectAuthError(
			resolveAuthContext(f.auth, withKey(created.key)),
			"invalid_api_key",
		);
	});

	it("rejects revoked (deleted) keys", async () => {
		const created = await f.issueOrgKey("revoked");
		await f.auth.api.deleteApiKey({
			body: { configId: API_KEY_CONFIG.org, keyId: created.id },
			headers: f.owner.headers,
		});
		await expectAuthError(
			resolveAuthContext(f.auth, withKey(created.key)),
			"invalid_api_key",
		);
	});

	it("rejects keys with an unknown prefix without a lookup", async () => {
		expect(configIdFromKey("nope")).toBeNull();
		await expectAuthError(
			resolveAuthContext(f.auth, withKey("nope")),
			"invalid_api_key",
		);
	});
});
