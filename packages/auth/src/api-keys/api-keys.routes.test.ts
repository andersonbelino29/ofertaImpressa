import { afterAll, describe, expect, it } from "bun:test";
import { type Body, createAccountFixture } from "../testing/account-fixture";

const f = await createAccountFixture();
afterAll(() => f.close());

const json = (headers: Record<string, string>) => ({
	...headers,
	"content-type": "application/json",
});

describe("POST /v1/organization/api-keys", () => {
	it("issues an org key usable on the same endpoints as a session", async () => {
		const issued = await f.call("/v1/organization/api-keys", {
			method: "POST",
			headers: json(f.owner.bearer),
			body: JSON.stringify({ name: "ci", profile: "readonly" }),
		});
		expect(issued.status).toBe(201);
		const { data: key } = (await issued.json()) as Body<{ key: string }>;
		expect(key.key.startsWith("org_")).toBe(true);

		const me = await f.call("/v1/me", { headers: { "x-api-key": key.key } });
		expect(me.status).toBe(200);
		expect(
			((await me.json()) as Body<Record<string, unknown>>).data,
		).toMatchObject({
			kind: "apiKey",
			organizationId: f.owner.organizationId,
			user: null,
		});

		const members = await f.call("/v1/organization/members", {
			headers: { "x-api-key": key.key },
		});
		expect(members.status).toBe(200);

		const denied = await f.call("/v1/organization/api-keys", {
			method: "POST",
			headers: json({ "x-api-key": key.key }),
			body: JSON.stringify({ name: "nope" }),
		});
		expect(denied.status).toBe(403);
	});

	it("403 when the role lacks apiKey:create", async () => {
		const member = await f.signUp("plain@acme.com");
		await f.addMember(f.owner.organizationId, member.userId, "member");
		await f.auth.api.setActiveOrganization({
			body: { organizationId: f.owner.organizationId },
			headers: member.headers,
		});
		const res = await f.call("/v1/organization/api-keys", {
			method: "POST",
			headers: json({
				authorization: member.headers.get("authorization") ?? "",
			}),
			body: JSON.stringify({ name: "x" }),
		});
		expect(res.status).toBe(403);
		expect(await res.json()).toMatchObject({ code: "forbidden" });
	});

	it("400 with field errors on invalid input", async () => {
		const res = await f.call("/v1/organization/api-keys", {
			method: "POST",
			headers: json(f.owner.bearer),
			body: JSON.stringify({ name: "", profile: "god-mode" }),
		});
		expect(res.status).toBe(400);
		const problem = (await res.json()) as { errors: { path: string }[] };
		expect(problem.errors.map((e) => e.path).sort()).toEqual([
			"name",
			"profile",
		]);
	});
});
