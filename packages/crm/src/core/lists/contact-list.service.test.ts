import { describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import {
	contactInput,
	createTestCrm,
	ORG_A,
	ORG_B,
	STORE_A2,
	STORE_B,
	whatsappFor,
} from "../../testing/fixtures";

const SORT = { field: "name", direction: "asc" } as const;
const MISSING = "0190a000-0000-7000-8000-0000000000ff";

async function failure(promise: Promise<unknown>): Promise<DomainError> {
	try {
		await promise;
	} catch (error) {
		if (error instanceof DomainError) return error;
		throw error;
	}
	throw new Error("expected a DomainError");
}

async function setup() {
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
	const caio = await t.contacts.create(
		ORG_A,
		contactInput({ name: "Caio Reis", whatsapp: whatsappFor(3) }),
	);
	t.events.events.length = 0;
	return { ...t, ana, bia, caio };
}

describe("ContactListService.create", () => {
	it("creates a list with its first members and publishes contact_list.created", async () => {
		const t = await setup();
		const list = await t.lists.create(ORG_A, {
			name: "  Churrasco ",
			description: "Clientes do açougue",
			contactIds: [t.ana.id, t.bia.id, t.ana.id],
		});
		expect(list).toMatchObject({
			name: "Churrasco",
			description: "Clientes do açougue",
			memberCount: 2,
			archivedAt: null,
		});
		expect(t.events.events).toEqual([
			{
				type: "contact_list.created",
				organizationId: ORG_A,
				payload: { listId: list.id, members: 2 },
			},
		]);
	});

	it("allows an empty list", async () => {
		const t = await setup();
		expect(
			await t.lists.create(ORG_A, { name: "Vazia", description: "" }),
		).toMatchObject({ memberCount: 0, description: null });
	});

	it("409 on name for a taken name (ignoring case); 400 for a blank or too long name", async () => {
		const t = await setup();
		await t.lists.create(ORG_A, { name: "VIP" });
		const taken = await failure(t.lists.create(ORG_A, { name: "vip" }));
		expect(taken.status).toBe(409);
		expect(taken.errors).toEqual([
			{
				path: "name",
				message: "Já existe uma lista com este nome.",
				code: "taken",
			},
		]);
		expect(
			(await failure(t.lists.create(ORG_A, { name: "  " }))).errors?.[0]
				?.message,
		).toBe("Informe o nome da lista.");
		expect(
			(await failure(t.lists.create(ORG_A, { name: "x".repeat(121) })))
				.errors?.[0]?.path,
		).toBe("name");
		expect(
			(
				await failure(
					t.lists.create(ORG_A, { name: "ok", description: "x".repeat(501) }),
				)
			).errors?.[0]?.path,
		).toBe("description");
	});

	it("400 on contactIds for contacts of another organization; nothing created", async () => {
		const t = await setup();
		const foreign = await t.contacts.create(
			ORG_B,
			contactInput({ storeId: STORE_B }),
		);
		const error = await failure(
			t.lists.create(ORG_A, {
				name: "Mista",
				contactIds: [t.ana.id, foreign.id],
			}),
		);
		expect(error.errors?.[0]?.message).toBe(
			"Há contatos indisponíveis ou de outra empresa na seleção.",
		);
		expect((await t.lists.summary(ORG_A)).total).toBe(0);
	});
});

describe("ContactListService.get / update / archive", () => {
	it("404 for another organization's list", async () => {
		const t = await setup();
		const list = await t.lists.create(ORG_A, { name: "VIP" });
		expect((await t.lists.get(ORG_A, list.id)).name).toBe("VIP");
		expect((await failure(t.lists.get(ORG_B, list.id))).status).toBe(404);
	});

	it("updates name and description, keeping the member count", async () => {
		const t = await setup();
		const list = await t.lists.create(ORG_A, {
			name: "VIP",
			contactIds: [t.ana.id],
		});
		t.clock.advance();
		const updated = await t.lists.update(ORG_A, list.id, {
			name: "VIP Ouro",
			description: "Top",
		});
		expect(updated).toMatchObject({
			name: "VIP Ouro",
			description: "Top",
			memberCount: 1,
			updatedAt: t.clock.now(),
		});
		expect(t.events.events.at(-1)?.payload).toEqual({
			listId: list.id,
			fields: ["name", "description"],
		});
	});

	it("returns the list untouched when nothing changes; only the description may change", async () => {
		const t = await setup();
		const list = await t.lists.create(ORG_A, { name: "VIP" });
		expect(await t.lists.update(ORG_A, list.id, { name: "VIP" })).toEqual(list);
		expect(
			(await t.lists.update(ORG_A, list.id, { description: "Nova" }))
				.description,
		).toBe("Nova");
		expect(t.events.types()).toEqual([
			"contact_list.created",
			"contact_list.updated",
		]);
	});

	it("409 when renaming to another list's name", async () => {
		const t = await setup();
		await t.lists.create(ORG_A, { name: "VIP" });
		const other = await t.lists.create(ORG_A, { name: "Outra" });
		expect(
			(await failure(t.lists.update(ORG_A, other.id, { name: "Vip" }))).status,
		).toBe(409);
	});

	it("archives: hidden, name free again, contact_list.archived", async () => {
		const t = await setup();
		const list = await t.lists.create(ORG_A, { name: "VIP" });
		await t.lists.archive(ORG_A, list.id);
		expect((await failure(t.lists.get(ORG_A, list.id))).status).toBe(404);
		expect(t.events.events.at(-1)).toEqual({
			type: "contact_list.archived",
			organizationId: ORG_A,
			payload: { listId: list.id },
		});
		expect((await t.lists.create(ORG_A, { name: "VIP" })).id).not.toBe(list.id);
		expect((await failure(t.lists.archive(ORG_A, list.id))).status).toBe(404);
	});
});

describe("ContactListService list / members", () => {
	it("lists with counts and summarizes", async () => {
		const t = await setup();
		await t.lists.create(ORG_A, { name: "B lista", contactIds: [t.ana.id] });
		await t.lists.create(ORG_A, { name: "A lista" });
		const page = await t.lists.list(ORG_A, {}, SORT, { limit: 10 });
		expect(page.items.map((l) => [l.name, l.memberCount])).toEqual([
			["A lista", 0],
			["B lista", 1],
		]);
		expect(await t.lists.summary(ORG_A)).toEqual({ total: 2 });
	});

	it("adds members (ignoring the ones already in), lists and removes them", async () => {
		const t = await setup();
		const list = await t.lists.create(ORG_A, {
			name: "VIP",
			contactIds: [t.ana.id],
		});
		expect(
			await t.lists.addMembers(ORG_A, list.id, {
				contactIds: [t.ana.id, t.bia.id, t.caio.id],
			}),
		).toEqual({ added: 2 });
		expect(t.events.events.at(-1)?.payload).toEqual({
			listId: list.id,
			added: 2,
		});
		const members = await t.lists.members(
			ORG_A,
			list.id,
			{ search: "a" },
			SORT,
			{ limit: 2 },
		);
		expect(members.items.map((c) => c.name)).toEqual([
			"Ana Paula",
			"Bia Lopes",
		]);
		expect(members.nextCursor).not.toBeNull();
		expect(
			(
				await t.lists.members(ORG_A, list.id, { storeIds: [STORE_A2] }, SORT, {
					limit: 10,
				})
			).items,
		).toHaveLength(1);

		await t.lists.removeMember(ORG_A, list.id, t.bia.id);
		expect(t.events.events.at(-1)).toEqual({
			type: "contact_list.member_removed",
			organizationId: ORG_A,
			payload: { listId: list.id, contactId: t.bia.id },
		});
		expect((await t.lists.get(ORG_A, list.id)).memberCount).toBe(2);
		expect(
			(await failure(t.lists.removeMember(ORG_A, list.id, t.bia.id))).status,
		).toBe(404);
	});

	it("404 for members of an unknown list; 400 for unavailable contacts", async () => {
		const t = await setup();
		expect(
			(await failure(t.lists.members(ORG_A, MISSING, {}, SORT, { limit: 10 })))
				.status,
		).toBe(404);
		expect(
			(
				await failure(
					t.lists.addMembers(ORG_A, MISSING, { contactIds: [t.ana.id] }),
				)
			).status,
		).toBe(404);
		expect(
			(await failure(t.lists.removeMember(ORG_A, MISSING, t.ana.id))).status,
		).toBe(404);
		const list = await t.lists.create(ORG_A, { name: "VIP" });
		const error = await failure(
			t.lists.addMembers(ORG_A, list.id, { contactIds: [MISSING] }),
		);
		expect(error.errors?.[0]?.path).toBe("contactIds");
		expect(
			(await failure(t.lists.addMembers(ORG_A, list.id, { contactIds: [] })))
				.code,
		).toBe("invalid_input");
	});
});
