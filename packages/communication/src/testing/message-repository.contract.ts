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
			externalId: null,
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

		it("finds a message by the provider's id within the organization", async () => {
			const org = randomUUIDv7();
			const contactId = randomUUIDv7();
			const saved = await repos.messages.insert(
				message(org, contactId, 1, { externalId: "wamid-1", status: "sent" }),
			);
			expect(await repos.messages.findByExternalId(org, "wamid-1")).toEqual(
				saved,
			);
			expect(await repos.messages.findByExternalId(org, "outro")).toBeNull();
			expect(
				await repos.messages.findByExternalId(randomUUIDv7(), "wamid-1"),
			).toBeNull();
		});

		it("refuses two messages with the same provider id in one organization", async () => {
			const org = randomUUIDv7();
			const contactId = randomUUIDv7();
			await repos.messages.insert(
				message(org, contactId, 1, { externalId: "dup" }),
			);
			await expect(
				repos.messages.insert(
					message(org, contactId, 2, { externalId: "dup" }),
				),
			).rejects.toThrow();
			await repos.messages.insert(
				message(randomUUIDv7(), contactId, 3, { externalId: "dup" }),
			);
		});

		it("updates the status of a message of the organization only", async () => {
			const org = randomUUIDv7();
			const saved = await repos.messages.insert(
				message(org, randomUUIDv7(), 1),
			);
			expect(await repos.messages.updateStatus(org, saved.id, "read")).toEqual({
				...saved,
				status: "read",
			});
			expect(
				await repos.messages.updateStatus(randomUUIDv7(), saved.id, "sent"),
			).toBeNull();
			expect(
				(await repos.messages.listByContact(org, saved.contactId, 5))[0]
					?.status,
			).toBe("read");
		});

		it("answers when the contact last wrote to us", async () => {
			const org = randomUUIDv7();
			const contactId = randomUUIDv7();
			expect(await repos.messages.lastInboundAt(org, contactId)).toBeNull();
			await repos.messages.insertMany([
				message(org, contactId, 1, {
					direction: "inbound",
					status: "received",
				}),
				message(org, contactId, 3, {
					direction: "inbound",
					status: "received",
				}),
				message(org, contactId, 5),
				message(org, randomUUIDv7(), 7, {
					direction: "inbound",
					status: "received",
				}),
			]);
			expect(await repos.messages.lastInboundAt(org, contactId)).toEqual(
				new Date(BASE + 3000),
			);
		});
	});
}
