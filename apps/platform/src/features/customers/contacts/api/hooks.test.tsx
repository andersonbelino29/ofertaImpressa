import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { list, mockFetch, ok } from "@/testing/fetch-mock";
import { createTestQueryClient, Providers } from "@/testing/render";
import { contactFixture, messageFixture, summaryFixture } from "../testing";
import {
	useBulkContacts,
	useChangeContactStatus,
	useContact,
	useContactLists,
	useContacts,
	useContactsSummary,
	useConversation,
	useDeleteContact,
	useEngagementToday,
	useImportContacts,
	useImproveWelcomeMessage,
	useSaveContact,
	useSaveWelcomeMessage,
	useSendMessage,
	useWelcomeMessage,
} from "./hooks";

const C = contactFixture({ id: "c1" });

function setup() {
	const client = createTestQueryClient();
	const wrapper = ({ children }: { children: ReactNode }) => (
		<Providers client={client}>{children}</Providers>
	);
	return { client, wrapper };
}

describe("contacts hooks", () => {
	it("reads lists, summary, detail, lists of a contact, engagement and conversation", async () => {
		mockFetch({
			"GET /v1/contacts": () => list([C]),
			"GET /v1/contacts/summary": () => ok(summaryFixture()),
			"GET /v1/contacts/c1": () => ok(C),
			"GET /v1/contacts/c1/lists": () => ok([]),
			"GET /v1/analytics/engagement-today": () =>
				ok({
					interactions: 0,
					yes: 0,
					registered: 0,
					conversionRate: 0,
					recurrenceRate: 0,
				}),
			"GET /v1/conversations/c1/messages": () => ok([messageFixture()]),
			"GET /v1/welcome-messages/s1": () =>
				ok({ storeId: "s1", body: "Oi", isDefault: true, updatedAt: null }),
		});
		const { wrapper } = setup();
		const { result } = renderHook(
			() => ({
				contacts: useContacts({}),
				summary: useContactsSummary(),
				contact: useContact("c1"),
				lists: useContactLists("c1"),
				engagement: useEngagementToday(),
				conversation: useConversation("c1"),
				welcome: useWelcomeMessage("s1"),
				disabled: useContact(undefined),
			}),
			{ wrapper },
		);
		await waitFor(() => expect(result.current.welcome.isSuccess).toBe(true));
		await waitFor(() =>
			expect(result.current.conversation.isSuccess).toBe(true),
		);
		expect(result.current.contacts.data?.items).toEqual([C]);
		expect(result.current.summary.data?.total).toBe(3);
		expect(result.current.contact.data).toEqual(C);
		expect(result.current.lists.data).toEqual([]);
		expect(result.current.engagement.data?.interactions).toBe(0);
		expect(result.current.disabled.fetchStatus).toBe("idle");
	});

	it("runs the writes and invalidates", async () => {
		const fetch = mockFetch({
			"POST /v1/contacts": () => ok(C),
			"PATCH /v1/contacts/c1": () => ok(C),
			"POST /v1/contacts/c1/status": () => ok(C),
			"DELETE /v1/contacts/c1": () => new Response(null, { status: 204 }),
			"POST /v1/contacts/bulk": () =>
				ok({ action: "inactivate", affected: 1, listId: null }),
			"POST /v1/contacts/imports": () =>
				ok({ imported: 1, updated: 0, skipped: [] }),
			"POST /v1/conversations/c1/messages": () => ok(messageFixture()),
			"PUT /v1/welcome-messages/s1": () =>
				ok({
					storeId: "s1",
					body: "Oi [NOME]",
					isDefault: false,
					updatedAt: null,
				}),
			"POST /v1/welcome-messages/improve": () => ok({ body: "Melhor" }),
		});
		const { wrapper, client } = setup();
		const { result } = renderHook(
			() => ({
				save: useSaveContact(),
				status: useChangeContactStatus(),
				remove: useDeleteContact(),
				bulk: useBulkContacts(),
				upload: useImportContacts(),
				send: useSendMessage("c1"),
				welcome: useSaveWelcomeMessage(),
				improve: useImproveWelcomeMessage(),
			}),
			{ wrapper },
		);
		await act(async () => {
			const input = { storeId: "s1", name: "Ana", whatsapp: "48999123456" };
			await result.current.save.mutateAsync({ input });
			await result.current.save.mutateAsync({ id: "c1", input });
			await result.current.status.mutateAsync({ id: "c1", status: "inactive" });
			await result.current.remove.mutateAsync("c1");
			await result.current.bulk.mutateAsync({
				action: "inactivate",
				contactIds: ["c1"],
			});
			await result.current.upload.mutateAsync({
				storeId: "s1",
				file: new File(["x"], "a.csv"),
			});
			await result.current.send.mutateAsync({ body: "Olá" });
			await result.current.welcome.mutateAsync({
				storeId: "s1",
				body: "Oi [NOME]",
			});
			await result.current.improve.mutateAsync("Oi");
		});
		expect(fetch.last("PATCH", /contacts\/c1/)?.body).not.toHaveProperty(
			"storeId",
		);
		expect(
			client.getQueryData(["communication", "welcome-messages", "s1"]),
		).toMatchObject({ body: "Oi [NOME]" });
	});
});
