import { describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import {
	contactInput,
	createTestCrm,
	ORG_A,
	ORG_B,
	STORE_A,
	STORE_A2,
	STORE_B,
	STORE_INACTIVE,
	whatsappFor,
} from "../../testing/fixtures";

const SORT = { field: "name", direction: "asc" } as const;
const PAGE = { limit: 100 };

async function setup() {
	const t = createTestCrm();
	const create = (overrides: Record<string, unknown> = {}) =>
		t.contacts.create(ORG_A, contactInput(overrides));
	return { ...t, create };
}

async function failure(promise: Promise<unknown>): Promise<DomainError> {
	try {
		await promise;
	} catch (error) {
		if (error instanceof DomainError) return error;
		throw error;
	}
	throw new Error("expected a DomainError");
}

describe("ContactService.create", () => {
	it("registers a manual contact with consent time and publishes contact.registered", async () => {
		const t = await setup();
		const contact = await t.create();
		expect(contact).toMatchObject({
			organizationId: ORG_A,
			storeId: STORE_A,
			name: "João Silva",
			whatsapp: "48999123456",
			source: "manual",
			status: "active",
			consent: true,
			consentAt: t.clock.now(),
			tags: ["Cliente frequente"],
			notes: null,
		});
		expect(t.events.events).toEqual([
			{
				type: "contact.registered",
				organizationId: ORG_A,
				payload: { contactId: contact.id, storeId: STORE_A, source: "manual" },
			},
		]);
	});

	it("leaves consentAt empty without consent", async () => {
		const t = await setup();
		expect((await t.create({ consent: false })).consentAt).toBeNull();
	});

	it("409 on whatsapp for a number already in the store; another store is fine", async () => {
		const t = await setup();
		await t.create();
		const error = await failure(t.create({ name: "Outro João" }));
		expect(error.status).toBe(409);
		expect(error.errors).toEqual([
			{
				path: "whatsapp",
				message: "Este WhatsApp já está cadastrado nesta loja.",
				code: "taken",
			},
		]);
		expect((await t.create({ storeId: STORE_A2 })).storeId).toBe(STORE_A2);
		expect(t.events.types()).toEqual([
			"contact.registered",
			"contact.registered",
		]);
	});

	it("400 on storeId for an inactive, unknown or foreign store", async () => {
		const t = await setup();
		for (const storeId of [
			STORE_INACTIVE,
			STORE_B,
			"0190a000-0000-7000-8000-0000000000ff",
		]) {
			const error = await failure(t.create({ storeId }));
			expect(error.code).toBe("invalid_input");
			expect(error.errors?.[0]).toMatchObject({
				path: "storeId",
				message: "Selecione uma loja ativa.",
			});
		}
	});

	it("400 with errors for invalid input, nothing written", async () => {
		const t = await setup();
		const error = await failure(t.create({ name: "", whatsapp: "123" }));
		expect(error.errors?.map((e) => e.path)).toEqual(["name", "whatsapp"]);
		expect(t.uow.state.contacts.size).toBe(0);
		expect(t.events.events).toEqual([]);
	});
});

describe("ContactService.get / update", () => {
	it("404 for another organization's contact", async () => {
		const t = await setup();
		const contact = await t.create();
		expect((await t.contacts.get(ORG_A, contact.id)).id).toBe(contact.id);
		expect((await failure(t.contacts.get(ORG_B, contact.id))).status).toBe(404);
	});

	it("updates the changed fields only and lists them in contact.updated", async () => {
		const t = await setup();
		const contact = await t.create();
		t.clock.advance();
		const updated = await t.contacts.update(ORG_A, contact.id, {
			name: "João Silva",
			whatsapp: "48 99912-0001",
			tags: ["VIP"],
			notes: "Prefere carnes",
		});
		expect(updated).toMatchObject({
			whatsapp: whatsappFor(1),
			tags: ["VIP"],
			notes: "Prefere carnes",
			updatedAt: t.clock.now(),
		});
		expect(t.events.events.at(-1)).toEqual({
			type: "contact.updated",
			organizationId: ORG_A,
			payload: { contactId: contact.id, fields: ["whatsapp", "tags", "notes"] },
		});
	});

	it("returns the contact untouched when nothing changes", async () => {
		const t = await setup();
		const contact = await t.create();
		expect(
			await t.contacts.update(ORG_A, contact.id, {
				name: "João Silva",
				tags: ["Cliente frequente"],
			}),
		).toEqual(contact);
		expect(t.events.types()).toEqual(["contact.registered"]);
	});

	it("sets and clears consentAt with consent", async () => {
		const t = await setup();
		const contact = await t.create({ consent: false });
		t.clock.advance();
		expect(
			(await t.contacts.update(ORG_A, contact.id, { consent: true })).consentAt,
		).toEqual(t.clock.now());
		expect(
			(await t.contacts.update(ORG_A, contact.id, { consent: false }))
				.consentAt,
		).toBeNull();
	});

	it("publishes contact.status_changed when the status changes in an edit", async () => {
		const t = await setup();
		const contact = await t.create();
		await t.contacts.update(ORG_A, contact.id, { status: "inactive" });
		expect(t.events.types()).toEqual([
			"contact.registered",
			"contact.updated",
			"contact.status_changed",
		]);
		expect(t.events.events.at(-1)?.payload).toEqual({
			contactId: contact.id,
			from: "active",
			to: "inactive",
		});
	});

	it("409 on whatsapp when the new number belongs to another contact of the store", async () => {
		const t = await setup();
		await t.create({ whatsapp: whatsappFor(1) });
		const other = await t.create({ whatsapp: whatsappFor(2) });
		const error = await failure(
			t.contacts.update(ORG_A, other.id, { whatsapp: whatsappFor(1) }),
		);
		expect(error.errors?.[0]?.path).toBe("whatsapp");
		expect(t.events.types()).not.toContain("contact.updated");
	});
});

describe("ContactService.changeStatus / delete", () => {
	it("changes the status once; the same status is an invalid transition", async () => {
		const t = await setup();
		const contact = await t.create();
		expect(
			(await t.contacts.changeStatus(ORG_A, contact.id, { status: "inactive" }))
				.status,
		).toBe("inactive");
		const error = await failure(
			t.contacts.changeStatus(ORG_A, contact.id, { status: "inactive" }),
		);
		expect(error.code).toBe("invalid_transition");
		expect(t.events.types()).toEqual([
			"contact.registered",
			"contact.status_changed",
		]);
	});

	it("soft deletes: hidden from reads and counts, the number is free again", async () => {
		const t = await setup();
		const contact = await t.create();
		await t.contacts.delete(ORG_A, contact.id);
		expect(t.uow.state.contacts.get(contact.id)?.deletedAt).toEqual(
			t.clock.now(),
		);
		expect((await failure(t.contacts.get(ORG_A, contact.id))).status).toBe(404);
		expect((await t.contacts.summary(ORG_A)).total).toBe(0);
		expect(t.events.events.at(-1)).toEqual({
			type: "contact.deleted",
			organizationId: ORG_A,
			payload: { contactId: contact.id },
		});
		expect((await t.create()).id).not.toBe(contact.id);
		expect((await failure(t.contacts.delete(ORG_A, contact.id))).status).toBe(
			404,
		);
	});
});

describe("ContactService.list / summary / export", () => {
	async function seeded() {
		const t = await setup();
		const old = await t.create({
			name: "Ana Antiga",
			whatsapp: whatsappFor(1),
		});
		const oldInactive = await t.create({
			name: "Bruno Inativo",
			whatsapp: whatsappFor(2),
			status: "inactive",
			consent: false,
		});
		t.clock.advance(73 * 3_600_000);
		const fresh = await t.create({
			name: "Carla Nova",
			whatsapp: whatsappFor(3),
			storeId: STORE_A2,
		});
		return { ...t, old, oldInactive, fresh };
	}

	it("filters the tabs with the clock's 72 h window", async () => {
		const t = await seeded();
		const names = async (tab: "all" | "new" | "active" | "inactive") =>
			(await t.contacts.list(ORG_A, { tab }, SORT, PAGE)).items.map(
				(c) => c.name,
			);
		expect(await names("all")).toEqual([
			"Ana Antiga",
			"Bruno Inativo",
			"Carla Nova",
		]);
		expect(await names("new")).toEqual(["Carla Nova"]);
		expect(await names("active")).toEqual(["Ana Antiga"]);
		expect(await names("inactive")).toEqual(["Bruno Inativo"]);
	});

	it("summarizes the cards and the tab counts, per store", async () => {
		const t = await seeded();
		expect(await t.contacts.summary(ORG_A)).toEqual({
			total: 3,
			new72h: 1,
			active: 2,
			consent: 2,
			inactive: 1,
			tabs: { all: 3, new: 1, active: 1, inactive: 1 },
		});
		expect(
			(await t.contacts.summary(ORG_A, { storeIds: [STORE_A2] })).total,
		).toBe(1);
		expect((await t.contacts.summary(ORG_B)).total).toBe(0);
	});

	it("exports every contact of the filter across pages", async () => {
		const t = await setup();
		for (let i = 0; i < 501; i++)
			await t.uow.repos.contacts.insert({
				organizationId: ORG_A,
				storeId: STORE_A,
				name: `Contato ${String(i).padStart(3, "0")}`,
				whatsapp: whatsappFor(i),
				consent: true,
				consentAt: null,
				source: "import",
				status: "active",
				tags: [],
				notes: null,
				lastMessageAt: null,
				deletedAt: null,
				createdAt: t.clock.now(),
				updatedAt: t.clock.now(),
			});
		const names: string[] = [];
		for await (const contact of t.contacts.exportRows(
			ORG_A,
			{ search: "Contato" },
			SORT,
		))
			names.push(contact.name);
		expect(names).toHaveLength(501);
		expect(new Set(names).size).toBe(501);
	});

	it("adds the store name to each exported row (null for an unknown store)", async () => {
		const t = await seeded();
		await t.uow.repos.contacts.insert({
			...t.old,
			storeId: "0190a000-0000-7000-8000-0000000000ff",
			whatsapp: whatsappFor(9),
		});
		const rows: [string, string | null][] = [];
		for await (const row of t.contacts.exportRows(ORG_A, {}, SORT))
			rows.push([row.name, row.storeName]);
		expect(rows).toEqual([
			["Ana Antiga", "Mercado Centro"],
			["Ana Antiga", null],
			["Bruno Inativo", "Mercado Centro"],
			["Carla Nova", "Mercado Bairro"],
		]);
	});

	it("tells whether a contact is new with the clock", async () => {
		const t = await seeded();
		expect(t.contacts.isNew(t.fresh)).toBe(true);
		expect(t.contacts.isNew(t.old)).toBe(false);
	});
});

describe("ContactService.listsOf", () => {
	it("lists the open lists of a contact; 404 for an unknown contact", async () => {
		const t = await setup();
		const contact = await t.create();
		const list = await t.lists.create(ORG_A, {
			name: "VIP",
			contactIds: [contact.id],
		});
		expect(await t.contacts.listsOf(ORG_A, contact.id)).toEqual([
			{ id: list.id, name: "VIP" },
		]);
		expect((await failure(t.contacts.listsOf(ORG_B, contact.id))).status).toBe(
			404,
		);
	});
});

describe("ContactService.bulk", () => {
	async function three() {
		const t = await setup();
		const a = await t.create({ name: "Ana Paula", whatsapp: whatsappFor(1) });
		const b = await t.create({
			name: "Bia Lopes",
			whatsapp: whatsappFor(2),
			status: "inactive",
		});
		const c = await t.create({ name: "Caio Reis", whatsapp: whatsappFor(3) });
		t.events.events.length = 0;
		return { ...t, a, b, c };
	}

	it("inactivates the selected active contacts", async () => {
		const t = await three();
		const result = await t.contacts.bulk(ORG_A, {
			action: "inactivate",
			contactIds: [t.a.id, t.b.id],
		});
		expect(result).toEqual({ action: "inactivate", affected: 1, listId: null });
		expect(t.uow.state.contacts.get(t.a.id)?.status).toBe("inactive");
		expect(t.events.events).toEqual([
			{
				type: "contact.status_changed",
				organizationId: ORG_A,
				payload: { contactId: t.a.id, from: "active", to: "inactive" },
			},
		]);
	});

	it("soft deletes the selected contacts", async () => {
		const t = await three();
		const result = await t.contacts.bulk(ORG_A, {
			action: "delete",
			contactIds: [t.a.id, t.c.id],
		});
		expect(result.affected).toBe(2);
		expect((await t.contacts.summary(ORG_A)).total).toBe(1);
		expect(t.events.types()).toEqual(["contact.deleted", "contact.deleted"]);
	});

	it("adds to an existing list, counting only new members", async () => {
		const t = await three();
		const list = await t.lists.create(ORG_A, {
			name: "VIP",
			contactIds: [t.a.id],
		});
		t.events.events.length = 0;
		const result = await t.contacts.bulk(ORG_A, {
			action: "add_to_list",
			contactIds: [t.a.id, t.b.id],
			listId: list.id,
		});
		expect(result).toEqual({
			action: "add_to_list",
			affected: 1,
			listId: list.id,
		});
		expect(t.events.events).toEqual([
			{
				type: "contact_list.members_added",
				organizationId: ORG_A,
				payload: { listId: list.id, added: 1 },
			},
		]);
	});

	it("creates the new list and adds the contacts in one transaction", async () => {
		const t = await three();
		const result = await t.contacts.bulk(ORG_A, {
			action: "add_to_list",
			contactIds: [t.a.id, t.c.id],
			newListName: " Churrasco ",
		});
		const list = await t.lists.get(ORG_A, result.listId ?? "");
		expect(list).toMatchObject({ name: "Churrasco", memberCount: 2 });
		expect(t.events.types()).toEqual([
			"contact_list.created",
			"contact_list.members_added",
		]);
	});

	it("409 on newListName for a taken name, 404 for an unknown list, 400 for a blank name", async () => {
		const t = await three();
		await t.lists.create(ORG_A, { name: "VIP" });
		t.events.events.length = 0;
		const taken = await failure(
			t.contacts.bulk(ORG_A, {
				action: "add_to_list",
				contactIds: [t.a.id],
				newListName: "vip",
			}),
		);
		expect(taken.errors?.[0]).toMatchObject({
			path: "newListName",
			message: "Já existe uma lista com este nome.",
		});
		const missing = await failure(
			t.contacts.bulk(ORG_A, {
				action: "add_to_list",
				contactIds: [t.a.id],
				listId: "0190a000-0000-7000-8000-0000000000ff",
			}),
		);
		expect(missing.status).toBe(404);
		const blank = await failure(
			t.contacts.bulk(ORG_A, {
				action: "add_to_list",
				contactIds: [t.a.id],
				newListName: "   ",
			}),
		);
		expect(blank.code).toBe("invalid_input");
		expect(t.events.events).toEqual([]);
	});

	it("400 on contactIds when a contact is deleted or from another organization; nothing changes", async () => {
		const t = await three();
		const foreign = await t.contacts.create(
			ORG_B,
			contactInput({ storeId: STORE_B }),
		);
		await t.contacts.delete(ORG_A, t.c.id);
		t.events.events.length = 0;
		for (const ids of [
			[t.a.id, foreign.id],
			[t.a.id, t.c.id],
		]) {
			const error = await failure(
				t.contacts.bulk(ORG_A, { action: "inactivate", contactIds: ids }),
			);
			expect(error.errors).toEqual([
				{
					path: "contactIds",
					message: "Há contatos indisponíveis ou de outra empresa na seleção.",
					code: "unavailable",
				},
			]);
		}
		expect(t.uow.state.contacts.get(t.a.id)?.status).toBe("active");
		expect(t.events.events).toEqual([]);
	});

	it("publishes nothing when the transaction fails", async () => {
		const t = await three();
		t.uow.failNext("lists.addMembers");
		await expect(
			t.contacts.bulk(ORG_A, {
				action: "add_to_list",
				contactIds: [t.a.id],
				newListName: "Nova",
			}),
		).rejects.toThrow("Injected failure");
		expect(t.events.events).toEqual([]);
		expect((await t.lists.summary(ORG_A)).total).toBe(0);
	});
});
