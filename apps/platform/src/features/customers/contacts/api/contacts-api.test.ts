import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { contactFixture, messageFixture, summaryFixture } from "../testing";
import { contactsApi } from "./contacts-api";

const C = contactFixture();

describe("contactsApi", () => {
	it("lists with the filters as CSV and returns the page", async () => {
		const fetch = mockFetch({
			"GET /v1/contacts": () => list([C], "next-1"),
		});
		const page = await contactsApi.contacts.list({
			tab: "new",
			storeId: ["s1", "s2"],
			limit: 12,
		});
		expect(page).toEqual({ items: [C], nextCursor: "next-1" });
		const sent = fetch.last("GET", /\/v1\/contacts$/);
		expect(sent?.url.searchParams.get("storeId")).toBe("s1,s2");
		expect(sent?.url.searchParams.get("tab")).toBe("new");
		expect(sent?.headers.get("traceparent")).toBeTruthy();
	});

	it("reads summary, detail and lists of a contact", async () => {
		const fetch = mockFetch({
			"GET /v1/contacts/summary": () => ok(summaryFixture()),
			"GET /v1/contacts/c1": () => ok(C),
			"GET /v1/contacts/c1/lists": () => ok([{ id: "l1", name: "VIP" }]),
		});
		expect(await contactsApi.contacts.summary(["s1"])).toEqual(
			summaryFixture(),
		);
		expect(fetch.last("GET", /summary/)?.url.searchParams.get("storeId")).toBe(
			"s1",
		);
		expect(await contactsApi.contacts.get("c1")).toEqual(C);
		expect(await contactsApi.contacts.lists("c1")).toEqual([
			{ id: "l1", name: "VIP" },
		]);
	});

	it("writes: create, update, status, delete, bulk", async () => {
		const fetch = mockFetch({
			"POST /v1/contacts": () => ok(C),
			"PATCH /v1/contacts/c1": () => ok(C),
			"POST /v1/contacts/c1/status": () => ok(C),
			"DELETE /v1/contacts/c1": () => new Response(null, { status: 204 }),
			"POST /v1/contacts/bulk": () =>
				ok({ action: "delete", affected: 2, listId: null }),
		});
		await contactsApi.contacts.create({
			storeId: "s1",
			name: "Ana",
			whatsapp: "48999123456",
		});
		expect(fetch.last("POST", /\/v1\/contacts$/)?.body).toMatchObject({
			name: "Ana",
		});
		await contactsApi.contacts.update("c1", { name: "Ana B" });
		await contactsApi.contacts.changeStatus("c1", "inactive");
		expect(fetch.last("POST", /status/)?.body).toEqual({ status: "inactive" });
		await contactsApi.contacts.delete("c1");
		expect(
			await contactsApi.contacts.bulk({
				action: "delete",
				contactIds: ["a", "b"],
			}),
		).toEqual({ action: "delete", affected: 2, listId: null });
	});

	it("uploads the import as multipart with the store", async () => {
		const fetch = mockFetch({
			"POST /v1/contacts/imports": () =>
				ok({ imported: 1, updated: 0, skipped: [] }),
		});
		const file = new File(["NOME;WHATSAPP"], "base.csv", { type: "text/csv" });
		expect(await contactsApi.contacts.import("s1", file)).toEqual({
			imported: 1,
			updated: 0,
			skipped: [],
		});
		const init = fetch.last("POST", /imports/);
		expect(init?.headers.get("content-type")).toBeNull();
	});

	it("downloads the CSV as a blob", async () => {
		const fetch = mockFetch({
			"GET /v1/contacts/export.csv": () =>
				new Response("nome;whatsapp", {
					headers: { "content-type": "text/csv" },
				}),
		});
		const blob = await contactsApi.contacts.exportCsv({ tab: "active" });
		expect(await blob.text()).toBe("nome;whatsapp");
		expect(fetch.last("GET", /export/)?.url.searchParams.get("tab")).toBe(
			"active",
		);
	});

	it("talks to communication and analytics", async () => {
		const fetch = mockFetch({
			"GET /v1/conversations/c1/messages": () => ok([messageFixture()]),
			"POST /v1/conversations/c1/messages": () => ok(messageFixture()),
			"GET /v1/welcome-messages/s1": () =>
				ok({ storeId: "s1", body: "Oi", isDefault: true, updatedAt: null }),
			"PUT /v1/welcome-messages/s1": () =>
				ok({
					storeId: "s1",
					body: "Oi [NOME]",
					isDefault: false,
					updatedAt: null,
				}),
			"POST /v1/welcome-messages/improve": () => ok({ body: "Melhor" }),
			"GET /v1/analytics/engagement-today": () =>
				ok({
					interactions: 4,
					yes: 1,
					registered: 2,
					conversionRate: 25,
					recurrenceRate: 50,
				}),
		});
		expect(await contactsApi.conversations.messages("c1")).toHaveLength(1);
		await contactsApi.conversations.send("c1", { body: "Olá" });
		expect(fetch.last("POST", /messages/)?.body).toEqual({ body: "Olá" });
		expect((await contactsApi.welcome.get("s1")).isDefault).toBe(true);
		expect((await contactsApi.welcome.save("s1", "Oi [NOME]")).body).toBe(
			"Oi [NOME]",
		);
		expect((await contactsApi.welcome.improve("Oi")).body).toBe("Melhor");
		expect((await contactsApi.analytics.engagementToday("s1")).yes).toBe(1);
		expect(
			fetch.last("GET", /engagement/)?.url.searchParams.get("storeId"),
		).toBe("s1");
	});

	it("turns a Problem into an ApiError with field errors", async () => {
		mockFetch({
			"POST /v1/contacts": () =>
				problem(409, "conflict", {
					errors: [
						{
							path: "whatsapp",
							message: "Este WhatsApp já está cadastrado nesta loja.",
							code: "taken",
						},
					],
				}),
		});
		const error = await contactsApi.contacts
			.create({ storeId: "s1", name: "Ana", whatsapp: "x" })
			.catch((e: unknown) => e);
		expect(error).toBeInstanceOf(ApiError);
		expect((error as ApiError).fieldErrors().whatsapp?.code).toBe("taken");
	});
});
