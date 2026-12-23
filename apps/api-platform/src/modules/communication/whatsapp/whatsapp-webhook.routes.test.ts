import { afterAll, describe, expect, it } from "bun:test";
import {
	connectWhatsapp,
	createTestCommunicationOnDb,
	type TestCommunicationOnDb,
	WHATSAPP_WEBHOOK_TOKEN,
} from "@offer-hub/communication/testing";
import type { Problem } from "@offer-hub/http";
import { createAreaFixture } from "../../../testing/area-fixture";
import { communicationModule } from "../communication.module";

type Body<T> = { data: T };
type Message = { direction: string; body: string; kind: string };

let comm: TestCommunicationOnDb;
const f = await createAreaFixture((t) => {
	comm = createTestCommunicationOnDb(t.db);
	return communicationModule({ auth: t.auth, communication: comm });
});
afterAll(() => f.close());

const json = async <T>(res: Response) => (await res.json()) as T;
const hook = (token: string, body: unknown) =>
	f.send("POST", `/v1/webhooks/dapi/${token}`, {}, body);

describe("POST /v1/webhooks/dapi/:token", () => {
	it("404 for an unknown token", async () => {
		const res = await hook("x".repeat(24), { event: "messages.received" });
		expect(res.status).toBe(404);
		expect((await json<Problem>(res)).code).toBe("not_found");
	});

	it("400 for a token that cannot be ours", async () => {
		const res = await hook("short", {});
		expect(res.status).toBe(400);
		await res.json();
	});

	it("answers 2xx, handled false, for a payload it cannot use", async () => {
		await connectWhatsapp(comm, f.owner.organizationId);
		const res = await hook(WHATSAPP_WEBHOOK_TOKEN, { nothing: true });
		expect(res.status).toBe(200);
		expect(
			(await json<Body<{ handled: boolean; reason: string }>>(res)).data,
		).toEqual({
			handled: false,
			reason: "invalid_payload",
		});
	});

	it("records an inbound message in the contact's conversation", async () => {
		const storeId = comm.stores.add(
			f.owner.organizationId,
			"Mercado Centro",
		).id;
		const contact = comm.contacts.add(f.owner.organizationId, {
			storeId,
			name: "Ana",
			whatsapp: "11987654321",
		});
		const res = await hook(WHATSAPP_WEBHOOK_TOKEN, {
			event: "messages.received",
			sessionId: "cloud-conn-1",
			data: {
				id: "MSG-1",
				type: "text",
				message: "Oi, tem picanha?",
				fromMe: false,
				from: { jid: "5511987654321@s.whatsapp.net" },
			},
		});
		expect(res.status).toBe(200);
		expect((await json<Body<{ handled: boolean }>>(res)).data.handled).toBe(
			true,
		);

		const list = await f.call(
			`/v1/conversations/${contact.contactId}/messages`,
			{
				headers: f.owner.bearer,
			},
		);
		expect((await json<Body<Message[]>>(list)).data).toMatchObject([
			{ direction: "inbound", body: "Oi, tem picanha?" },
		]);
	});
});
