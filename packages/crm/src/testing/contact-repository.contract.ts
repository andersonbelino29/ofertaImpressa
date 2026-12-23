import { beforeAll, describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import { randomUUIDv7 } from "bun";
import type { Contact, NewContact } from "../core/contacts/contact";
import {
	CONTACT_SORT_FIELDS,
	type ContactFilter,
	type CrmRepositories,
} from "../core/ports";
import { whatsappFor } from "./fixtures";

const BASE = Date.parse("2026-11-01T12:00:00.000Z");
const at = (hours: number) => new Date(BASE + hours * 3_600_000);
/** "Novos" window of the seed: created at hour ≥ 100. */
const NEW_SINCE = at(100);

export function contactRepositoryContract(
	name: string,
	setup: () => Promise<CrmRepositories>,
) {
	describe(`ContactRepository contract (${name})`, () => {
		let repos: CrmRepositories;
		beforeAll(async () => {
			repos = await setup();
		});

		const insert = (
			organizationId: string,
			storeId: string,
			overrides: Partial<NewContact> & { name: string; seed: number },
		) => {
			const { seed, ...rest } = overrides;
			const createdAt = rest.createdAt ?? at(seed);
			return repos.contacts.insert({
				organizationId,
				storeId,
				whatsapp: whatsappFor(seed),
				consent: true,
				consentAt: createdAt,
				source: "kiosk",
				status: "active",
				tags: [],
				notes: null,
				lastMessageAt: null,
				deletedAt: null,
				createdAt,
				updatedAt: createdAt,
				...rest,
			});
		};

		async function seed() {
			const org = randomUUIDv7();
			const other = randomUUIDv7();
			const store = randomUUIDv7();
			const store2 = randomUUIDv7();
			const ana = await insert(org, store, {
				name: "Ana Souza",
				seed: 1,
				tags: ["VIP", "Açougue"],
			});
			const bruno = await insert(org, store, {
				name: "Bruno Lima",
				seed: 2,
				status: "inactive",
			});
			const carla = await insert(org, store2, {
				name: "Carla Dias",
				seed: 101,
				source: "import",
			});
			const davi = await insert(org, store, {
				name: "Davi Rocha",
				seed: 102,
				consent: false,
				consentAt: null,
			});
			const eva = await insert(org, store2, {
				name: "Eva Martins",
				seed: 3,
				tags: ["padaria"],
			});
			const gone = await insert(org, store, {
				name: "Fabio Excluido",
				seed: 4,
				deletedAt: at(5),
			});
			const foreign = await insert(other, store, {
				name: "Ana Souza",
				seed: 1,
			});
			return {
				org,
				other,
				store,
				store2,
				ana,
				bruno,
				carla,
				davi,
				eva,
				gone,
				foreign,
			};
		}

		const names = async (org: string, filter: ContactFilter) =>
			(
				await repos.contacts.list(
					org,
					{ newSince: NEW_SINCE, ...filter },
					{ field: "name", direction: "asc" },
					{ limit: 100 },
				)
			).items.map((c) => c.name);

		it("inserts with a UUID v7 id and finds it inside the organization only", async () => {
			const { org, other, store, ana } = await seed();
			expect(ana.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
			expect(ana.tags).toEqual(["VIP", "Açougue"]);
			expect((await repos.contacts.findById(org, ana.id))?.name).toBe(
				"Ana Souza",
			);
			expect(await repos.contacts.findById(other, ana.id)).toBeNull();
			expect(
				(await repos.contacts.findByWhatsapp(org, store, whatsappFor(1)))?.id,
			).toBe(ana.id);
			expect(
				await repos.contacts.findByWhatsapp(
					org,
					randomUUIDv7(),
					whatsappFor(1),
				),
			).toBeNull();
		});

		it("finds the oldest contact with a number across stores", async () => {
			const { org, other, ana } = await seed();
			expect(
				(await repos.contacts.findAnyByWhatsapp(org, whatsappFor(1)))?.id,
			).toBe(ana.id);
			expect(
				await repos.contacts.findAnyByWhatsapp(org, whatsappFor(9)),
			).toBeNull();
			expect(
				(await repos.contacts.findAnyByWhatsapp(other, whatsappFor(1)))
					?.organizationId,
			).toBe(other);
		});

		it("hides soft-deleted contacts from every read", async () => {
			const { org, store, gone } = await seed();
			expect(await repos.contacts.findById(org, gone.id)).toBeNull();
			expect(
				await repos.contacts.findByWhatsapp(org, store, whatsappFor(4)),
			).toBeNull();
			expect(await repos.contacts.findManyByIds(org, [gone.id])).toEqual([]);
			expect(
				await repos.contacts.findAnyByWhatsapp(org, whatsappFor(4)),
			).toBeNull();
			expect(await names(org, {})).not.toContain("Fabio Excluido");
			expect(
				(await repos.contacts.counts(org, { newSince: NEW_SINCE })).total,
			).toBe(5);
			expect(await repos.contacts.countByStore(org, store)).toBe(3);
			await expect(
				repos.contacts.update(org, gone.id, { name: "x" }),
			).rejects.toMatchObject({ code: "not_found" });
		});

		it("keeps the WhatsApp unique per store among non-deleted contacts", async () => {
			const { org, other, store, store2 } = await seed();
			await expect(
				insert(org, store, { name: "Outra Ana", seed: 1 }),
			).rejects.toMatchObject({
				code: "conflict",
				errors: [{ path: "whatsapp", code: "taken" }],
			});
			// another store, another organization, or a deleted twin: allowed
			expect(
				(await insert(org, store2, { name: "Ana B", seed: 1 })).id,
			).toBeString();
			expect(
				(await insert(other, store2, { name: "Ana C", seed: 1 })).id,
			).toBeString();
			expect(
				(await insert(org, store, { name: "Fabio Volta", seed: 4 })).id,
			).toBeString();
		});

		it("reports an update to a taken number as a conflict on whatsapp", async () => {
			const { org, bruno } = await seed();
			await expect(
				repos.contacts.update(org, bruno.id, { whatsapp: whatsappFor(1) }),
			).rejects.toMatchObject({
				code: "conflict",
				errors: [{ path: "whatsapp" }],
			});
		});

		it("filters by store, search (name, digits, tag), tab and list", async () => {
			const { org, store2, ana, eva } = await seed();
			expect(await names(org, { storeIds: [store2] })).toEqual([
				"Carla Dias",
				"Eva Martins",
			]);
			expect(await names(org, { search: "ana" })).toEqual(["Ana Souza"]);
			expect(await names(org, { search: "(48) 99912-0102" })).toEqual([
				"Davi Rocha",
			]);
			expect(await names(org, { search: "çoug" })).toEqual(["Ana Souza"]);
			expect(await names(org, { search: "PADA" })).toEqual(["Eva Martins"]);
			expect(await names(org, { search: "%_x" })).toEqual([]);
			expect(await names(org, { tab: "new" })).toEqual([
				"Carla Dias",
				"Davi Rocha",
			]);
			expect(await names(org, { tab: "active" })).toEqual([
				"Ana Souza",
				"Eva Martins",
			]);
			expect(await names(org, { tab: "inactive" })).toEqual(["Bruno Lima"]);
			expect(await names(org, { tab: "all" })).toHaveLength(5);

			const list = await repos.lists.insert({
				organizationId: org,
				name: "Lista filtro",
				description: null,
				archivedAt: null,
				createdAt: at(0),
				updatedAt: at(0),
			});
			await repos.lists.addMembers(org, list.id, [ana.id, eva.id], at(0));
			expect(await names(org, { listId: list.id })).toEqual([
				"Ana Souza",
				"Eva Martins",
			]);
			expect(await names(org, { excludeListId: list.id })).toEqual([
				"Bruno Lima",
				"Carla Dias",
				"Davi Rocha",
			]);
			expect(
				await names(org, {
					listId: list.id,
					storeIds: [store2],
					search: "eva",
				}),
			).toEqual(["Eva Martins"]);
		});

		for (const field of CONTACT_SORT_FIELDS) {
			for (const direction of ["asc", "desc"] as const) {
				it(`sorts by ${field} ${direction} and pages without repeats`, async () => {
					const { org } = await seed();
					const sort = { field, direction };
					const all = (await repos.contacts.list(org, {}, sort, { limit: 100 }))
						.items;
					const value = (c: Contact) =>
						field === "name" ? c.name : c.createdAt.toISOString();
					const sign = direction === "asc" ? 1 : -1;
					for (let i = 1; i < all.length; i++) {
						const a = value(all[i - 1] as Contact);
						const b = value(all[i] as Contact);
						expect(sign * (a < b ? -1 : a > b ? 1 : 0)).toBeLessThanOrEqual(0);
					}
					const first = await repos.contacts.list(org, {}, sort, { limit: 3 });
					expect(first.nextCursor).not.toBeNull();
					const second = await repos.contacts.list(org, {}, sort, {
						limit: 3,
						cursor: first.nextCursor ?? undefined,
					});
					expect(second.nextCursor).toBeNull();
					expect([...first.items, ...second.items].map((c) => c.id)).toEqual(
						all.map((c) => c.id),
					);
				});
			}
		}

		it("counts total, new, active, consent, inactive and active-not-new", async () => {
			const { org, store2 } = await seed();
			expect(await repos.contacts.counts(org, { newSince: NEW_SINCE })).toEqual(
				{
					total: 5,
					new72h: 2,
					active: 4,
					consent: 4,
					inactive: 1,
					activeNotNew: 2,
				},
			);
			expect(
				await repos.contacts.counts(org, {
					newSince: NEW_SINCE,
					storeIds: [store2],
				}),
			).toEqual({
				total: 2,
				new72h: 1,
				active: 2,
				consent: 2,
				inactive: 0,
				activeNotNew: 1,
			});
			expect(
				(await repos.contacts.counts(randomUUIDv7(), { newSince: NEW_SINCE }))
					.total,
			).toBe(0);
		});

		it("builds the audience: active, with consent, by store and by list", async () => {
			const { org, store, store2, ana, eva } = await seed();
			const audience = await repos.contacts.audience(org, {});
			expect(audience.map((c) => c.name)).toEqual([
				"Ana Souza",
				"Carla Dias",
				"Eva Martins",
			]);
			expect(audience[0]).toEqual({
				id: ana.id,
				storeId: store,
				name: "Ana Souza",
				whatsapp: whatsappFor(1),
			});
			expect(
				(await repos.contacts.audience(org, { storeId: store2 })).map(
					(c) => c.name,
				),
			).toEqual(["Carla Dias", "Eva Martins"]);
			const list = await repos.lists.insert({
				organizationId: org,
				name: "Lista audiencia",
				description: null,
				archivedAt: null,
				createdAt: at(0),
				updatedAt: at(0),
			});
			await repos.lists.addMembers(org, list.id, [eva.id], at(0));
			expect(
				(
					await repos.contacts.audience(org, { listId: list.id, storeId: null })
				).map((c) => c.id),
			).toEqual([eva.id]);
		});

		it("lists contacts created in a period and counts the base until a date", async () => {
			const { org, store2, carla, davi } = await seed();
			const created = await repos.contacts.createdBetween(org, {
				from: at(100),
				to: at(102),
			});
			expect(created).toEqual([
				{ id: carla.id, storeId: store2, source: "import", createdAt: at(101) },
				{
					id: davi.id,
					storeId: davi.storeId,
					source: "kiosk",
					createdAt: at(102),
				},
			]);
			expect(
				await repos.contacts.createdBetween(org, {
					from: at(0),
					to: at(200),
					storeIds: [store2],
				}),
			).toHaveLength(2);
			expect(
				await repos.contacts.countCreatedUntil(org, { until: at(3) }),
			).toBe(3);
			expect(
				await repos.contacts.countCreatedUntil(org, {
					until: at(200),
					storeIds: [store2],
				}),
			).toBe(2);
		});

		it("finds many by ids and by numbers of a store", async () => {
			const { org, other, store, ana, bruno, foreign } = await seed();
			expect(
				(
					await repos.contacts.findManyByIds(org, [
						ana.id,
						bruno.id,
						foreign.id,
					])
				)
					.map((c) => c.id)
					.sort(),
			).toEqual([ana.id, bruno.id].sort());
			expect(await repos.contacts.findManyByIds(org, [])).toEqual([]);
			expect(
				(
					await repos.contacts.findManyByWhatsapp(org, store, [
						whatsappFor(1),
						whatsappFor(3),
						whatsappFor(4),
					])
				).map((c) => c.name),
			).toEqual(["Ana Souza"]);
			expect(await repos.contacts.findManyByWhatsapp(other, store, [])).toEqual(
				[],
			);
		});

		it("updates one or many inside the organization only", async () => {
			const { org, other, ana, bruno, gone, foreign } = await seed();
			const updated = await repos.contacts.update(org, ana.id, {
				tags: ["novo"],
				notes: "liga cedo",
			});
			expect(updated).toMatchObject({ tags: ["novo"], notes: "liga cedo" });
			await expect(
				repos.contacts.update(other, ana.id, { name: "x" }),
			).rejects.toBeInstanceOf(DomainError);
			const changed = await repos.contacts.updateMany(
				org,
				[ana.id, bruno.id, gone.id, foreign.id],
				{ lastMessageAt: at(300) },
			);
			expect(changed).toBe(2);
			expect(
				(await repos.contacts.findById(org, bruno.id))?.lastMessageAt,
			).toEqual(at(300));
			expect(
				(await repos.contacts.findById(other, foreign.id))?.lastMessageAt,
			).toBeNull();
			expect(
				await repos.contacts.updateMany(org, [], { status: "inactive" }),
			).toBe(0);
		});
	});
}
