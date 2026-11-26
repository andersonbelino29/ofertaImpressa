import { beforeAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import type { NewMessage } from "../core/conversations/message";
import type { CommunicationRepositories } from "../core/ports";

const BASE = Date.parse("2026-11-01T12:00:00.000Z");

export function messageRepositoryContract(
	name: string,
	setup: () => Promise<CommunicationRepositories>,
) {
	describe(`MessageRepository contract (${name})`, () => {
		let repos: CommunicationRepositories;
		beforeAll(async () => {
			repos = await setup();
		});

		const message = (
			organizationId: string,
			contactId: string,
			n: number,
			overrides: Partial<NewMessage> = {},
		): NewMessage => ({
			organizationId,
			contactId,
			storeId: randomUUIDv7(),
			direction: "outbound",
			kind: "manual",
			campaignId: null,
			body: `m${n}`,
			status: "queued",
			aiGenerated: false,
			createdAt: new Date(BASE + n * 1000),
			...overrides,
		});

		it("inserts one and returns it with an id", async () => {
			const org = randomUUIDv7();
			const contactId = randomUUIDv7();
			const input = message(org, contactId, 1);
			const saved = await repos.messages.insert(input);
			expect(saved).toEqual({ ...input, id: saved.id });
		});

		it("lists a contact's messages oldest first, the last `limit` only", async () => {
			const org = randomUUIDv7();
			const contactId = randomUUIDv7();
			expect(await repos.messages.insertMany([])).toBe(0);
			expect(
				await repos.messages.insertMany([
					message(org, contactId, 3, {
						kind: "campaign",
						status: "sent",
						aiGenerated: true,
					}),
					message(org, contactId, 1),
					message(org, contactId, 2, {
						direction: "inbound",
						status: "received",
					}),
					message(org, randomUUIDv7(), 4),
					message(randomUUIDv7(), contactId, 5),
				]),
			).toBe(5);
			const all = await repos.messages.listByContact(org, contactId, 10);
			expect(all.map((m) => m.body)).toEqual(["m1", "m2", "m3"]);
			expect(all[2]).toMatchObject({
				kind: "campaign",
				status: "sent",
				aiGenerated: true,
			});
			const last = await repos.messages.listByContact(org, contactId, 2);
			expect(last.map((m) => m.body)).toEqual(["m2", "m3"]);
		});
	});
}
