import { afterAll, describe, expect, it } from "bun:test";
import { TEST_PASSWORD } from "../testing/create-test-auth";
import { createOwnerFixture } from "../testing/fixtures";

const f = await createOwnerFixture();
await f.issueOrgKey();
afterAll(() => f.close());

describe("audit hook", () => {
	it("records auth events", () => {
		const actions = f.audits.map((a) => a.action);
		expect(actions).toContain("auth.sign_up");
		expect(actions).toContain("organization.create");
		expect(actions).toContain("organization.set_active");
		expect(actions).toContain("api_key.create");
	});

	it("attributes events to the actor and target", () => {
		const created = f.audits.find((a) => a.action === "organization.create");
		expect(created).toMatchObject({
			actor: { type: "user", id: f.owner.userId },
			target: { type: "organization", id: f.organizationId },
			outcome: "success",
		});
	});

	it("never contains secrets", () => {
		const serialized = JSON.stringify(f.audits);
		expect(serialized).not.toContain(TEST_PASSWORD);
		expect(serialized).not.toContain("org_");
		expect(serialized).not.toContain(f.owner.token);
	});
});
