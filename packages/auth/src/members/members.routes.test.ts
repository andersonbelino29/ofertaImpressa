import { afterAll, describe, expect, it } from "bun:test";
import { type Body, createAccountFixture } from "../testing/account-fixture";

const f = await createAccountFixture();
afterAll(() => f.close());

type MembersPage = Body<{ user: { email: string } }[]> & {
	meta: {
		page: { hasMore: boolean; nextCursor: string | null; limit: number };
	};
};

describe("GET /v1/organization/members", () => {
	it("lists members with cursor pagination", async () => {
		for (const n of [1, 2]) {
			// distinct createdAt: within the same millisecond the order falls back to the id
			await Bun.sleep(2);
			const extra = await f.signUp(`member${n}@acme.com`);
			await f.addMember(f.owner.organizationId, extra.userId, "member");
		}
		const get = async (query: string) =>
			(await (
				await f.call(`/v1/organization/members${query}`, {
					headers: f.owner.bearer,
				})
			).json()) as MembersPage;

		const first = await get("?limit=2");
		expect(first.data.map((m) => m.user.email)).toEqual([
			"owner@acme.com",
			"member1@acme.com",
		]);
		expect(first.meta.page).toMatchObject({ limit: 2, hasMore: true });

		const second = await get(`?limit=2&cursor=${first.meta.page.nextCursor}`);
		expect(second.data.map((m) => m.user.email)).toEqual(["member2@acme.com"]);
		expect(second.meta.page).toMatchObject({
			hasMore: false,
			nextCursor: null,
		});
	});

	it("400 on a tampered cursor", async () => {
		const res = await f.call("/v1/organization/members?cursor=abc", {
			headers: f.owner.bearer,
		});
		expect(res.status).toBe(400);
	});

	it("only lists the caller's organization", async () => {
		const other = await f.signUpWithOrg("boss@other.com", "other");
		const res = (await (
			await f.call("/v1/organization/members", { headers: other.bearer })
		).json()) as MembersPage;
		expect(res.data.map((m) => m.user.email)).toEqual(["boss@other.com"]);
	});

	it("searches by name or e-mail", async () => {
		const res = (await (
			await f.call("/v1/organization/members?search=MEMBER2", {
				headers: f.owner.bearer,
			})
		).json()) as MembersPage;
		expect(res.data.map((m) => m.user.email)).toEqual(["member2@acme.com"]);
	});
});
