import { describe, expect, it } from "bun:test";
import {
	contactInput,
	createTestCrm,
	ORG_A,
	ORG_B,
	STORE_A,
	STORE_A2,
	whatsappFor,
} from "../testing/fixtures";
import type { CrmRepositories, UnitOfWork } from "./ports";
import { createContactDirectory } from "./public-api";

const kiosk = (overrides: Record<string, unknown> = {}) => ({
	storeId: STORE_A,
	name: "Maria Souza",
	whatsapp: whatsappFor(7),
	consent: true as const,
	source: "kiosk" as const,
	...overrides,
});

describe("ContactDirectory.registerFromKiosk", () => {
	it("creates an active contact with consent and publishes contact.registered", async () => {
		const t = createTestCrm();
		const result = await t.directory.registerFromKiosk(
			ORG_A,
			kiosk({ source: "simulation" }),
		);
		expect(result.created).toBe(true);
		expect(t.uow.state.contacts.get(result.contactId)).toMatchObject({
			source: "simulation",
			status: "active",
			consent: true,
			consentAt: t.clock.now(),
		});
		expect(t.events.events).toEqual([
			{
				type: "contact.registered",
				organizationId: ORG_A,
				payload: {
					contactId: result.contactId,
					storeId: STORE_A,
					source: "simulation",
				},
			},
		]);
	});

	it("returns the existing contact of the same store (created: false); another store creates", async () => {
		const t = createTestCrm();
		const first = await t.directory.registerFromKiosk(ORG_A, kiosk());
		expect(
			await t.directory.registerFromKiosk(ORG_A, kiosk({ name: "Outro Nome" })),
		).toEqual({ contactId: first.contactId, created: false });
		expect(
			(await t.directory.registerFromKiosk(ORG_A, kiosk({ storeId: STORE_A2 })))
				.created,
		).toBe(true);
		expect(t.events.types()).toEqual([
			"contact.registered",
			"contact.registered",
		]);
	});

	it("creates again after the contact was deleted", async () => {
		const t = createTestCrm();
		const first = await t.directory.registerFromKiosk(ORG_A, kiosk());
		await t.contacts.delete(ORG_A, first.contactId);
		expect((await t.directory.registerFromKiosk(ORG_A, kiosk())).created).toBe(
			true,
		);
	});

	it("rejects invalid input", async () => {
		const t = createTestCrm();
		await expect(
			t.directory.registerFromKiosk(ORG_A, kiosk({ whatsapp: "123" })),
		).rejects.toMatchObject({ code: "invalid_input" });
	});

	it("answers created: false when a concurrent tap registered the number first", async () => {
		const t = createTestCrm();
		const racing: UnitOfWork = {
			repos: t.uow.repos,
			async run<T>(work: (repos: CrmRepositories) => Promise<T>) {
				await t.directory.registerFromKiosk(ORG_A, kiosk());
				return t.uow.run(work);
			},
		};
		const directory = createContactDirectory({
			uow: racing,
			events: t.events,
			clock: t.clock,
		});
		const result = await directory.registerFromKiosk(ORG_A, kiosk());
		expect(result.created).toBe(false);
		expect(t.events.types()).toEqual(["contact.registered"]);
	});

	it("rethrows a failure that is not a duplicate", async () => {
		const t = createTestCrm();
		t.uow.failNext("contacts.insert");
		await expect(t.directory.registerFromKiosk(ORG_A, kiosk())).rejects.toThrow(
			"Injected failure",
		);
	});
});

describe("ContactDirectory reads", () => {
	async function seeded() {
		const t = createTestCrm();
		const ana = await t.contacts.create(
			ORG_A,
			contactInput({ name: "Ana Paula", whatsapp: whatsappFor(1) }),
		);
		const bia = await t.contacts.create(
			ORG_A,
			contactInput({
				name: "Bia Lopes",
				whatsapp: whatsappFor(2),
				storeId: STORE_A2,
			}),
		);
		await t.contacts.create(
			ORG_A,
			contactInput({
				name: "Caio Sem",
				whatsapp: whatsappFor(3),
				consent: false,
			}),
		);
		await t.contacts.create(
			ORG_A,
			contactInput({
				name: "Dora Inativa",
				whatsapp: whatsappFor(4),
				status: "inactive",
			}),
		);
		return { ...t, ana, bia };
	}

	it("audience: active with consent, by store or list", async () => {
		const t = await seeded();
		expect(await t.directory.audience(ORG_A, {})).toEqual([
			{
				contactId: t.ana.id,
				storeId: STORE_A,
				name: "Ana Paula",
				whatsapp: whatsappFor(1),
			},
			{
				contactId: t.bia.id,
				storeId: STORE_A2,
				name: "Bia Lopes",
				whatsapp: whatsappFor(2),
			},
		]);
		expect(
			(await t.directory.audience(ORG_A, { storeId: STORE_A2 })).map(
				(m) => m.name,
			),
		).toEqual(["Bia Lopes"]);
		const list = await t.lists.create(ORG_A, {
			name: "VIP",
			contactIds: [t.ana.id],
		});
		expect(
			(await t.directory.audience(ORG_A, { listId: list.id })).map(
				(m) => m.name,
			),
		).toEqual(["Ana Paula"]);
		expect(await t.directory.audience(ORG_B, {})).toEqual([]);
	});

	it("finds contacts by id", async () => {
		const t = await seeded();
		expect(await t.directory.findContacts(ORG_A, [])).toEqual([]);
		expect(
			(await t.directory.findContacts(ORG_A, [t.bia.id])).map(
				(m) => m.contactId,
			),
		).toEqual([t.bia.id]);
		expect(await t.directory.findContacts(ORG_B, [t.bia.id])).toEqual([]);
	});

	it("finds a contact by its national number in any store", async () => {
		const t = await seeded();
		expect(await t.directory.findByWhatsapp(ORG_A, whatsappFor(2))).toEqual({
			contactId: t.bia.id,
			storeId: STORE_A2,
			name: t.bia.name,
			whatsapp: whatsappFor(2),
		});
		expect(await t.directory.findByWhatsapp(ORG_A, whatsappFor(9))).toBeNull();
		expect(await t.directory.findByWhatsapp(ORG_B, whatsappFor(2))).toBeNull();
	});

	it("touches lastMessageAt", async () => {
		const t = await seeded();
		const at = new Date("2026-11-10T15:00:00.000Z");
		await t.directory.touchLastMessage(ORG_A, [], at);
		await t.directory.touchLastMessage(ORG_A, [t.ana.id], at);
		expect(t.uow.state.contacts.get(t.ana.id)?.lastMessageAt).toEqual(at);
		expect(t.uow.state.contacts.get(t.bia.id)?.lastMessageAt).toBeNull();
	});

	it("new contacts in a period, the base until a date and the count per store", async () => {
		const t = await seeded();
		const now = t.clock.now();
		const facts = await t.directory.newContacts(ORG_A, {
			from: now,
			to: now,
			storeIds: [STORE_A2],
		});
		expect(facts).toEqual([
			{ id: t.bia.id, storeId: STORE_A2, source: "manual", createdAt: now },
		]);
		expect(await t.directory.baseCount(ORG_A, { until: now })).toBe(4);
		expect(
			await t.directory.baseCount(ORG_A, {
				until: new Date(now.getTime() - 1),
			}),
		).toBe(0);
		expect(await t.directory.countByStore(ORG_A, STORE_A)).toBe(3);
	});
});
