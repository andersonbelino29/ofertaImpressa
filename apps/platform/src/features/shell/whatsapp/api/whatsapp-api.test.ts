import { describe, expect, it } from "vitest";
import { mockFetch, ok } from "@/testing/fetch-mock";
import { CONNECTED, whatsappTemplate } from "../testing";
import { createWhatsappApi, whatsappApi } from "./whatsapp-api";

const T = whatsappTemplate();

describe("whatsappApi", () => {
	it("calls status, connect-session and disconnect", async () => {
		const fetch = mockFetch({
			"GET /v1/whatsapp": () => ok(CONNECTED),
			"POST /v1/whatsapp/connect-session": () =>
				ok({
					publishableKey: "pk_live_x",
					mode: "coexistence",
					webhookUrl: "https://api.example.com/v1/webhooks/dapi/abc",
					metadata: { organizationId: "o1" },
				}),
			"DELETE /v1/whatsapp": () => ok(CONNECTED),
		});
		expect((await whatsappApi.status()).status).toBe("connected");
		const session = await whatsappApi.connectSession("coexistence");
		expect(session.publishableKey).toBe("pk_live_x");
		expect(fetch.last("POST", /connect-session$/)?.body).toEqual({
			mode: "coexistence",
		});
		await whatsappApi.disconnect();
		expect(fetch.last("DELETE", /whatsapp$/)).toBeTruthy();
	});

	it("lists, creates, syncs and deletes templates", async () => {
		const fetch = mockFetch({
			"GET /v1/whatsapp/templates": () => ok([T]),
			"POST /v1/whatsapp/templates": () => ok(T),
			"POST /v1/whatsapp/templates/sync": () => ok([T]),
			"DELETE /v1/whatsapp/templates/t1": () =>
				new Response(null, { status: 204 }),
		});
		const api = createWhatsappApi();
		expect(await api.templates()).toEqual([T]);
		const input = {
			name: "quinta",
			category: "marketing",
			body: "Oi",
		} as const;
		expect(await api.createTemplate(input)).toEqual(T);
		expect(fetch.last("POST", /templates$/)?.body).toEqual(input);
		expect(await api.syncTemplates()).toEqual([T]);
		await api.deleteTemplate("t1");
		expect(fetch.last("DELETE", /templates\/t1$/)).toBeTruthy();
	});
});
