import { afterAll, describe, expect, it } from "bun:test";
import { createOwnerFixture } from "../testing/fixtures";

const f = await createOwnerFixture();
afterAll(() => f.close());

const post = (path: string, body: unknown) =>
	f.auth.handler(
		new Request(`http://localhost:3002/api/auth${path}`, {
			method: "POST",
			headers: {
				authorization: f.owner.headers.get("authorization") ?? "",
				"content-type": "application/json",
				origin: "http://localhost:3001",
			},
			body: JSON.stringify(body),
		}),
	);

describe("uuidGuard", () => {
	it("answers 400 INVALID_ID for a malformed id instead of a database error", async () => {
		const res = await post("/organization/set-active", {
			organizationId: "abc",
		});
		expect(res.status).toBe(400);
		expect(await res.json()).toMatchObject({ code: "INVALID_ID" });
	});

	it("lets well-formed ids through to Better Auth", async () => {
		const res = await post("/organization/set-active", {
			organizationId: f.organizationId,
		});
		expect(res.status).toBe(200);
	});

	it("accepts an email where a member id or email is expected", async () => {
		const res = await post("/organization/remove-member", {
			memberIdOrEmail: "nobody@example.com",
			organizationId: f.organizationId,
		});
		// Reaches Better Auth, which answers that this member doesn't exist.
		expect(await res.json()).toMatchObject({ code: "MEMBER_NOT_FOUND" });
	});
});
