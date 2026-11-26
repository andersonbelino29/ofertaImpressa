import { describe, expect, it } from "vitest";
import { list, mockFetch, ok } from "@/testing/fetch-mock";
import { contactFixture, listFixture } from "../../contacts/testing";
import { listsApi } from "./lists-api";

const L = listFixture();

describe("listsApi", () => {
	it("lists, summarizes and reads", async () => {
		const fetch = mockFetch({
			"GET /v1/contact-lists": () => list([L]),
			"GET /v1/contact-lists/summary": () => ok({ total: 1 }),
			"GET /v1/contact-lists/l1": () => ok(L),
		});
		expect(await listsApi.list({ search: "vip" })).toEqual({
			items: [L],
			nextCursor: null,
		});
		expect(
			fetch.last("GET", /contact-lists$/)?.url.searchParams.get("search"),
		).toBe("vip");
		expect(await listsApi.summary()).toEqual({ total: 1 });
		expect(await listsApi.get("l1")).toEqual(L);
	});

	it("writes and manages members", async () => {
		const fetch = mockFetch({
			"POST /v1/contact-lists": () => ok(L),
			"PATCH /v1/contact-lists/l1": () => ok(L),
			"DELETE /v1/contact-lists/l1": () => new Response(null, { status: 204 }),
			"GET /v1/contact-lists/l1/members": () => list([contactFixture()], "n"),
			"POST /v1/contact-lists/l1/members": () => ok({ added: 2 }),
			"DELETE /v1/contact-lists/l1/members/c1": () =>
				new Response(null, { status: 204 }),
		});
		await listsApi.create({ name: "VIP", contactIds: ["c1"] });
		expect(fetch.last("POST", /contact-lists$/)?.body).toEqual({
			name: "VIP",
			contactIds: ["c1"],
		});
		await listsApi.update("l1", { name: "VIP 2" });
		await listsApi.archive("l1");
		expect((await listsApi.members("l1", { limit: 12 })).nextCursor).toBe("n");
		expect(await listsApi.addMembers("l1", ["c1", "c2"])).toEqual({ added: 2 });
		await listsApi.removeMember("l1", "c1");
		expect(fetch.last("DELETE", /members\/c1/)).toBeTruthy();
	});
});
