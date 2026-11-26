import { beforeAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import type { ContactListView } from "../core/lists/contact-list";
import { CONTACT_LIST_SORT_FIELDS, type CrmRepositories } from "../core/ports";
import { whatsappFor } from "./fixtures";

const BASE = Date.parse("2026-11-01T12:00:00.000Z");
const at = (n: number) => new Date(BASE + n * 1000);

export function contactListRepositoryContract(
	name: string,
	setup: () => Promise<CrmRepositories>,
) {
	describe(`ContactListRepository contract (${name})`, () => {
		let repos: CrmRepositories;
		beforeAll(async () => {
			repos = await setup();
		});

		const insertList = (org: string, listName: string, n: number) =>
			repos.lists.insert({
				organizationId: org,
				name: listName,
				description: n % 2 ? `Descrição ${n}` : null,
				archivedAt: null,
				createdAt: at(n),
				updatedAt: at(n),
			});

		const insertContact = (
			org: string,
			n: number,
			deletedAt: Date | null = null,
		) =>
			repos.contacts.insert({
				organizationId: org,
				storeId: randomUUIDv7(),
				name: `Contato ${n}`,
				whatsapp: whatsappFor(n),
				consent: true,
				consentAt: at(0),
				source: "manual",
				status: "active",
				tags: [],
				notes: null,
				lastMessageAt: null,
				deletedAt,
				createdAt: at(0),
				updatedAt: at(0),
			});

		async function seed() {
			const org = randomUUIDv7();
			const other = randomUUIDv7();
			const vip = await insertList(org, "VIP", 1);
			const carnes = await insertList(org, "Carnes", 2);
			await insertList(org, "Bebidas", 3);
			await insertList(org, "Padaria", 4);
			await insertList(org, "Hortifruti", 5);
			const foreign = await insertList(other, "VIP", 1);
			const c1 = await insertContact(org, 1);
			const c2 = await insertContact(org, 2);
			const c3 = await insertContact(org, 3);
			return { org, other, vip, carnes, foreign, c1, c2, c3 };
		}

		const listNames = async (org: string, search?: string) =>
			(
				await repos.lists.list(
					org,
					{ search },
					{ field: "name", direction: "asc" },
					{ limit: 100 },
				)
			).items.map((l) => l.name);

		it("inserts, finds by id and by name ignoring case, inside the organization", async () => {
			const { org, other, vip, foreign } = await seed();
			expect(vip.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
			expect(await repos.lists.findById(org, vip.id)).toMatchObject({
				name: "VIP",
				description: "Descrição 1",
				memberCount: 0,
			});
			expect((await repos.lists.findByName(org, "vip"))?.id).toBe(vip.id);
			expect(await repos.lists.findByName(org, "Nenhuma")).toBeNull();
			expect(await repos.lists.findById(other, vip.id)).toBeNull();
			expect((await repos.lists.findById(other, foreign.id))?.name).toBe("VIP");
		});

		it("keeps names unique among non-archived lists (409 on name)", async () => {
			const { org, vip } = await seed();
			await expect(insertList(org, "vip", 9)).rejects.toMatchObject({
				code: "conflict",
				errors: [{ path: "name" }],
			});
			await repos.lists.update(org, vip.id, { archivedAt: at(10) });
			expect((await insertList(org, "VIP", 11)).id).toBeString();
			const carnes = await repos.lists.findByName(org, "Carnes");
			await expect(
				repos.lists.update(org, carnes?.id ?? "", { name: "VIP" }),
			).rejects.toMatchObject({ code: "conflict", errors: [{ path: "name" }] });
		});

		it("hides archived lists and counts the open ones", async () => {
			const { org, carnes } = await seed();
			await repos.lists.update(org, carnes.id, { archivedAt: at(20) });
			expect(await repos.lists.findById(org, carnes.id)).toBeNull();
			expect(await repos.lists.findByName(org, "Carnes")).toBeNull();
			expect(await listNames(org)).toEqual([
				"Bebidas",
				"Hortifruti",
				"Padaria",
				"VIP",
			]);
			expect(await repos.lists.countActive(org)).toBe(4);
			await expect(
				repos.lists.update(org, carnes.id, { name: "x" }),
			).rejects.toMatchObject({ code: "not_found" });
		});

		it("searches by name", async () => {
			const { org } = await seed();
			expect(await listNames(org, "ar")).toEqual(["Carnes", "Padaria"]);
			expect(await listNames(org, "%")).toEqual([]);
		});

		for (const field of CONTACT_LIST_SORT_FIELDS) {
			for (const direction of ["asc", "desc"] as const) {
				it(`sorts by ${field} ${direction} and pages without repeats`, async () => {
					const { org } = await seed();
					const sort = { field, direction };
					const all = (await repos.lists.list(org, {}, sort, { limit: 100 }))
						.items;
					const value = (l: ContactListView) =>
						field === "name" ? l.name : l.createdAt.toISOString();
					const sign = direction === "asc" ? 1 : -1;
					for (let i = 1; i < all.length; i++) {
						const a = value(all[i - 1] as ContactListView);
						const b = value(all[i] as ContactListView);
						expect(sign * (a < b ? -1 : a > b ? 1 : 0)).toBeLessThanOrEqual(0);
					}
					const first = await repos.lists.list(org, {}, sort, { limit: 3 });
					const second = await repos.lists.list(org, {}, sort, {
						limit: 3,
						cursor: first.nextCursor ?? undefined,
					});
					expect(second.nextCursor).toBeNull();
					expect([...first.items, ...second.items].map((l) => l.id)).toEqual(
						all.map((l) => l.id),
					);
				});
			}
		}

		it("adds members once, counts only non-deleted contacts and removes them", async () => {
			const { org, other, vip, carnes, c1, c2, c3 } = await seed();
			expect(
				await repos.lists.addMembers(org, vip.id, [c1.id, c2.id], at(1)),
			).toBe(2);
			expect(
				await repos.lists.addMembers(org, vip.id, [c2.id, c3.id], at(2)),
			).toBe(1);
			expect(await repos.lists.addMembers(org, vip.id, [], at(2))).toBe(0);
			await repos.lists.addMembers(org, carnes.id, [c1.id], at(3));
			expect((await repos.lists.findById(org, vip.id))?.memberCount).toBe(3);
			await repos.contacts.update(org, c3.id, { deletedAt: at(4) });
			expect((await repos.lists.findById(org, vip.id))?.memberCount).toBe(2);
			const listed = await repos.lists.list(
				org,
				{ search: "VIP" },
				{ field: "name", direction: "asc" },
				{ limit: 10 },
			);
			expect(listed.items[0]?.memberCount).toBe(2);

			expect(await repos.lists.listsOfContact(org, c1.id)).toEqual([
				{ id: carnes.id, name: "Carnes" },
				{ id: vip.id, name: "VIP" },
			]);
			expect(await repos.lists.listsOfContact(other, c1.id)).toEqual([]);

			expect(await repos.lists.removeMember(other, vip.id, c1.id)).toBe(false);
			expect(await repos.lists.removeMember(org, vip.id, c1.id)).toBe(true);
			expect(await repos.lists.removeMember(org, vip.id, c1.id)).toBe(false);
			expect(await repos.lists.listsOfContact(org, c1.id)).toEqual([
				{ id: carnes.id, name: "Carnes" },
			]);
		});

		it("updates name and description inside the organization only", async () => {
			const { org, other, vip } = await seed();
			expect(
				await repos.lists.update(org, vip.id, {
					name: "VIP Ouro",
					description: null,
					updatedAt: at(50),
				}),
			).toMatchObject({
				name: "VIP Ouro",
				description: null,
				updatedAt: at(50),
			});
			await expect(
				repos.lists.update(other, vip.id, { name: "x" }),
			).rejects.toMatchObject({ code: "not_found" });
		});
	});
}
