import { afterAll, describe, expect, it } from "bun:test";
import { type Body, createAccountFixture } from "../testing/account-fixture";

const f = await createAccountFixture();
afterAll(() => f.close());

describe("GET /v1/me", () => {
	it("401 Problem without credentials", async () => {
		const res = await f.call("/v1/me");
		expect(res.status).toBe(401);
		expect(res.headers.get("content-type")).toBe("application/problem+json");
		expect(await res.json()).toMatchObject({
			code: "unauthenticated",
			status: 401,
		});
	});

	it("returns the caller after sign-up → org → set-active (Bearer)", async () => {
		const res = await f.call("/v1/me", { headers: f.owner.bearer });
		expect(res.status).toBe(200);
		const body = (await res.json()) as Body<Record<string, unknown>>;
		expect(body.data).toMatchObject({
			kind: "user",
			organizationId: f.owner.organizationId,
			role: "owner",
			user: { email: "owner@acme.com" },
		});
		expect(body.meta.requestId).toBeTruthy();
	});

	it("401 for an invalid API key", async () => {
		const res = await f.call("/v1/me", {
			headers: { "x-api-key": "org_invalid" },
		});
		expect(res.status).toBe(401);
		expect(((await res.json()) as { code: string }).code).toBe(
			"invalid_api_key",
		);
	});
});
