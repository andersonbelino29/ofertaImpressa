import { afterAll, describe, expect, it } from "bun:test";
import { createPlatformFixture } from "../../testing/platform-fixture";

const f = await createPlatformFixture("ops-mkt");
afterAll(() => f.close());

const OPS = {
	email: "ops@ofertahub.test",
	password: "ops-fixture-password",
};

async function opsHeaders() {
	const res = await f.app.handle(
		new Request("http://localhost/v1/ops/login", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(OPS),
		}),
	);
	expect(res.status).toBe(200);
	const json = (await res.json()) as { data: { token: string } };
	return { authorization: `Bearer ${json.data.token}` };
}

describe("ops routes", () => {
	it("rejects a bad login", async () => {
		const denied = await f.app.handle(
			new Request("http://localhost/v1/ops/login", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ email: OPS.email, password: "nope" }),
			}),
		);
		expect(denied.status).toBe(401);
	});

	it("requires the ops bearer on protected routes", async () => {
		const res = await f.app.handle(
			new Request("http://localhost/v1/ops/organizations"),
		);
		expect(res.status).toBe(401);
	});

	it("lists organizations and extends / patches the subscription", async () => {
		const { bearer, organizationId } = f.owner;
		const account = await f.app.handle(
			new Request("http://localhost/v1/account", { headers: bearer }),
		);
		expect(account.status).toBe(200);

		const headers = await opsHeaders();
		const listed = await f.app.handle(
			new Request("http://localhost/v1/ops/organizations", { headers }),
		);
		expect(listed.status).toBe(200);
		const body = (await listed.json()) as {
			data: Array<{
				id: string;
				ownerEmail: string | null;
				status: string | null;
			}>;
		};
		expect(body.data.some((row) => row.id === organizationId)).toBe(true);
		expect(body.data.find((row) => row.id === organizationId)?.ownerEmail).toBe(
			"owner@ops-mkt.com",
		);

		const extended = await f.app.handle(
			new Request(
				`http://localhost/v1/ops/organizations/${organizationId}/extend-trial`,
				{
					method: "POST",
					headers: { ...headers, "content-type": "application/json" },
					body: JSON.stringify({ days: 30 }),
				},
			),
		);
		expect(extended.status).toBe(200);
		expect(await extended.json()).toMatchObject({
			data: { id: organizationId, status: "trialing", plan: "trial" },
		});

		const patched = await f.app.handle(
			new Request(
				`http://localhost/v1/ops/organizations/${organizationId}/subscription`,
				{
					method: "PATCH",
					headers: { ...headers, "content-type": "application/json" },
					body: JSON.stringify({ plan: "monthly", status: "active" }),
				},
			),
		);
		expect(patched.status).toBe(200);
		expect(await patched.json()).toMatchObject({
			data: { plan: "monthly", status: "active" },
		});
	});
});
