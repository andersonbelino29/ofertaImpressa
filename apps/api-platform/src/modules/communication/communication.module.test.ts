import { afterAll, describe, expect, it } from "bun:test";
import {
	createTestCommunicationOnDb,
	type TestCommunicationOnDb,
} from "@offer-hub/communication/testing";
import { createAreaFixture } from "../../testing/area-fixture";
import { communicationModule, communicationTags } from "./communication.module";

type Body<T> = { data: T };

let comm: TestCommunicationOnDb;
const f = await createAreaFixture((t) => {
	comm = createTestCommunicationOnDb(t.db);
	return communicationModule({ auth: t.auth, communication: comm });
});
afterAll(() => f.close());

const owner = f.owner.bearer;
const json = async <T>(res: Response) => (await res.json()) as T;

describe("communication module", () => {
	it("exposes one tag per module", () => {
		expect(communicationTags.map((t) => t.name)).toEqual([
			"Message campaigns",
			"Welcome messages",
			"Conversations",
			"WhatsApp",
			"WhatsApp webhooks",
		]);
	});

	it("create → send → the messages are recorded in each conversation", async () => {
		const org = f.owner.organizationId;
		const store = comm.stores.add(org, "Mercado Centro");
		const ana = comm.contacts.add(org, { storeId: store.id, name: "Ana" });
		const bia = comm.contacts.add(org, { storeId: store.id, name: "Bia" });

		const created = await f.send("POST", "/v1/message-campaigns", owner, {
			name: "Quinta da Carne",
			storeId: store.id,
			body: "Olá [NOME]! Hoje é *Quinta da Carne* no [LOJA].",
			aiGenerated: true,
		});
		expect(created.status).toBe(201);
		const campaign = (await json<Body<{ id: string }>>(created)).data;

		const sent = await f.send(
			"POST",
			`/v1/message-campaigns/${campaign.id}/send`,
			owner,
		);
		expect(
			(await json<Body<{ recipientsCount: number }>>(sent)).data
				.recipientsCount,
		).toBe(2);

		for (const [contact, name] of [
			[ana, "Ana"],
			[bia, "Bia"],
		] as const) {
			const res = await f.call(
				`/v1/conversations/${contact.contactId}/messages`,
				{
					headers: owner,
				},
			);
			expect((await json<Body<unknown[]>>(res)).data).toEqual([
				expect.objectContaining({
					direction: "outbound",
					kind: "campaign",
					status: "sent",
					aiGenerated: true,
					body: `Olá ${name}! Hoje é *Quinta da Carne* no Mercado Centro.`,
				}),
			]);
			expect(contact.lastMessageAt).not.toBeNull();
		}

		const list = await f.call("/v1/message-campaigns?status=sent", {
			headers: owner,
		});
		expect(
			(await json<Body<{ id: string }[]>>(list)).data.map((c) => c.id),
		).toEqual([campaign.id]);
	});

	it("a scheduled campaign is sent once by processDue", async () => {
		const org = f.owner.organizationId;
		const store = comm.stores.add(org, "Mercado Bairro");
		comm.contacts.add(org, { storeId: store.id, name: "Caio" });
		const created = await f.send("POST", "/v1/message-campaigns", owner, {
			name: "Sexta do Peixe",
			storeId: store.id,
			body: "Peixe fresco!",
		});
		const campaign = (await json<Body<{ id: string }>>(created)).data;
		const at = new Date(comm.clock.now().getTime() + 60_000);
		const scheduled = await f.send(
			"POST",
			`/v1/message-campaigns/${campaign.id}/schedule`,
			owner,
			{
				scheduledAt: at.toISOString(),
			},
		);
		expect(scheduled.status).toBe(200);
		await scheduled.json();
		const later = new Date(at.getTime() + 1000);
		const [first, second] = await Promise.all([
			comm.campaigns.processDue(later),
			comm.campaigns.processDue(later),
		]);
		expect([...(first?.sent ?? []), ...(second?.sent ?? [])]).toEqual([
			{ organizationId: org, campaignId: campaign.id, recipientsCount: 1 },
		]);
		const res = await f.call(`/v1/message-campaigns/${campaign.id}`, {
			headers: owner,
		});
		expect((await json<Body<{ status: string }>>(res)).data.status).toBe(
			"sent",
		);
	});
});
