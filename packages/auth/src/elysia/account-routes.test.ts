import { afterAll, describe, expect, it } from "bun:test";
import { createAccountFixture } from "../testing/account-fixture";

const f = await createAccountFixture();
afterAll(() => f.close());

describe("accountRoutes", () => {
	it("mounts members and api keys under /v1/organization", async () => {
		const members = await f.call("/v1/organization/members", {
			headers: f.owner.bearer,
		});
		expect(members.status).toBe(200);
		const keys = await f.call("/v1/organization/api-keys", {
			method: "POST",
			headers: { ...f.owner.bearer, "content-type": "application/json" },
			body: JSON.stringify({ name: "ci" }),
		});
		expect(keys.status).toBe(201);
	});
});
