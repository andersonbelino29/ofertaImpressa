import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { list, mockFetch, ok } from "@/testing/fetch-mock";
import { createTestQueryClient, Providers } from "@/testing/render";
import { contactFixture, listFixture } from "../../contacts/testing";
import {
	useAddListMembers,
	useAllContactLists,
	useArchiveContactList,
	useContactList,
	useContactListsPage,
	useContactListsSummary,
	useCreateContactList,
	useListMembers,
	useRemoveListMember,
	useUpdateContactList,
} from "./hooks";

const L = listFixture({ id: "l1" });

function wrapper({ children }: { children: ReactNode }) {
	return <Providers client={createTestQueryClient()}>{children}</Providers>;
}

describe("lists hooks", () => {
	it("reads", async () => {
		mockFetch({
			"GET /v1/contact-lists": () => list([L]),
			"GET /v1/contact-lists/summary": () => ok({ total: 1 }),
			"GET /v1/contact-lists/l1": () => ok(L),
			"GET /v1/contact-lists/l1/members": () => list([contactFixture()]),
		});
		const { result } = renderHook(
			() => ({
				page: useContactListsPage({}),
				all: useAllContactLists(),
				summary: useContactListsSummary(),
				detail: useContactList("l1"),
				members: useListMembers("l1", {}),
			}),
			{ wrapper },
		);
		await waitFor(() => expect(result.current.members.isSuccess).toBe(true));
		await waitFor(() => expect(result.current.detail.isSuccess).toBe(true));
		expect(result.current.page.data?.items).toEqual([L]);
		expect(result.current.summary.data?.total).toBe(1);
	});

	it("writes", async () => {
		const fetch = mockFetch({
			"POST /v1/contact-lists": () => ok(L),
			"PATCH /v1/contact-lists/l1": () => ok(L),
			"DELETE /v1/contact-lists/l1": () => new Response(null, { status: 204 }),
			"POST /v1/contact-lists/l1/members": () => ok({ added: 1 }),
			"DELETE /v1/contact-lists/l1/members/c1": () =>
				new Response(null, { status: 204 }),
		});
		const { result } = renderHook(
			() => ({
				create: useCreateContactList(),
				update: useUpdateContactList(),
				archive: useArchiveContactList(),
				add: useAddListMembers(),
				remove: useRemoveListMember(),
			}),
			{ wrapper },
		);
		await act(async () => {
			await result.current.create.mutateAsync({ name: "VIP" });
			await result.current.update.mutateAsync({
				id: "l1",
				input: { name: "VIP 2" },
			});
			await result.current.add.mutateAsync({ id: "l1", contactIds: ["c1"] });
			await result.current.remove.mutateAsync({ id: "l1", contactId: "c1" });
			await result.current.archive.mutateAsync("l1");
		});
		expect(fetch.requests.map((r) => r.method)).toEqual([
			"POST",
			"PATCH",
			"POST",
			"DELETE",
			"DELETE",
		]);
	});
});
