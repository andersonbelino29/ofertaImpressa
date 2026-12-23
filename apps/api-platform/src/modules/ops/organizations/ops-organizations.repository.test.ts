import { afterAll, describe, expect, it } from "bun:test";
import { createTestAuth, TEST_PASSWORD } from "@offer-hub/auth/testing";
import { createOpsOrganizationsRepository } from "./ops-organizations.repository";

const t = await createTestAuth();
afterAll(() => t.close());

describe("createOpsOrganizationsRepository", () => {
	it("lists organizations with the first owner and subscription when present", async () => {
		const repos = createOpsOrganizationsRepository(t.db);
		const owner = await t.signUp("owner-dir@acme.com");
		const org = await t.createActiveOrganization(owner.headers, "dir-org");
		expect(await repos.hasOrganization(org.id)).toBe(true);
		expect(await repos.ownerEmail(org.id)).toBe("owner-dir@acme.com");

		const listed = await repos.list();
		const row = listed.find((item) => item.id === org.id);
		expect(row).toMatchObject({
			name: "dir-org",
			slug: "dir-org",
			ownerEmail: "owner-dir@acme.com",
			plan: null,
			status: null,
		});
		expect(
			await repos.hasOrganization("0190a000-0000-7000-8000-000000000099"),
		).toBe(false);
		expect(TEST_PASSWORD.length).toBeGreaterThan(8);
	});
});
