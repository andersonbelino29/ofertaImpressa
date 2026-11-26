import { beforeAll, describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import { randomUUIDv7 } from "bun";
import {
	KIOSK_STATUSES,
	type Kiosk,
	type KioskStatus,
} from "../core/kiosks/kiosk";
import {
	KIOSK_SORT_FIELDS,
	type KioskFilter,
	type KioskSort,
	type KiosksRepositories,
} from "../core/ports";
import { BASE_TIME, newKiosk } from "./fixtures";

const RANK: Record<KioskSort["field"], (k: Kiosk) => string | number> = {
	name: (k) => k.name,
	createdAt: (k) => k.createdAt.getTime(),
	status: (k) => KIOSK_STATUSES.indexOf(k.status),
};

export function kioskRepositoryContract(
	name: string,
	setup: () => Promise<KiosksRepositories>,
) {
	describe(`KioskRepository contract (${name})`, () => {
		let repos: KiosksRepositories;
		beforeAll(async () => {
			repos = await setup();
		});

		const insert = (
			org: string,
			kioskName: string,
			n: number,
			overrides: Partial<Kiosk> = {},
		) =>
			repos.kiosks.insert(
				newKiosk(org, {
					name: kioskName,
					createdAt: new Date(BASE_TIME + n * 1000),
					updatedAt: new Date(BASE_TIME + n * 1000),
					...overrides,
				}),
			);

		async function seed() {
			const org = randomUUIDv7();
			const storeA = randomUUIDv7();
			const storeB = randomUUIDv7();
			const statuses: KioskStatus[] = [
				"active",
				"pending_activation",
				"inactive",
				"active",
				"pending_activation",
			];
			const names = ["Entrada", "Caixa", "Fundos", "Açougue", "Padaria"];
			const kiosks: Kiosk[] = [];
			for (const [i, kioskName] of names.entries()) {
				kiosks.push(
					await insert(org, kioskName, i + 1, {
						storeId: i < 3 ? storeA : storeB,
						status: statuses[i],
					}),
				);
			}
			await insert(randomUUIDv7(), "Entrada", 1, { storeId: storeA });
			return { org, storeA, storeB, kiosks };
		}

		it("inserts with defaults and finds by id within the organization", async () => {
			const org = randomUUIDv7();
			const kiosk = await insert(org, "Totem", 1, {
				screenInches: 21.5,
				paperWidth: 58,
			});
			expect(kiosk.id).toMatch(/^[0-9a-f-]{36}$/);
			expect(await repos.kiosks.findById(org, kiosk.id)).toEqual(kiosk);
			expect(kiosk).toMatchObject({
				screenInches: 21.5,
				paperWidth: 58,
				code: null,
			});
			expect(await repos.kiosks.findById(randomUUIDv7(), kiosk.id)).toBeNull();
		});

		it("updates and refuses a code taken in any organization", async () => {
			const org = randomUUIDv7();
			const code = `C${randomUUIDv7().replace(/-/g, "").slice(-9).toUpperCase()}`;
			const a = await insert(org, "A", 1);
			const b = await insert(randomUUIDv7(), "B", 2);
			const updated = await repos.kiosks.update(org, a.id, {
				code,
				status: "active",
			});
			expect(updated).toMatchObject({ code, status: "active" });
			expect(await repos.kiosks.codeExists(code)).toBe(true);
			expect(await repos.kiosks.codeExists("0000000000")).toBe(false);
			const dup = await repos.kiosks
				.update(b.organizationId, b.id, { code })
				.catch((e: unknown) => e);
			expect(dup).toBeInstanceOf(DomainError);
			expect((dup as DomainError).code).toBe("conflict");
		});

		it("404 when updating another organization's kiosk", async () => {
			const kiosk = await insert(randomUUIDv7(), "A", 1);
			await expect(
				repos.kiosks.update(randomUUIDv7(), kiosk.id, { name: "X" }),
			).rejects.toMatchObject({ code: "not_found" });
		});

		it("filters by search, status and store", async () => {
			const { org, storeB, kiosks } = await seed();
			const list = (filter: KioskFilter) =>
				repos.kiosks
					.list(org, filter, { field: "name", direction: "asc" }, { limit: 50 })
					.then((page) => page.items.map((k) => k.name));
			expect(await list({})).toEqual([
				"Açougue",
				"Caixa",
				"Entrada",
				"Fundos",
				"Padaria",
			]);
			expect(await list({ search: "ENT" })).toEqual(["Entrada"]);
			expect(await list({ search: "100%_" })).toEqual([]);
			expect(await list({ status: ["active"] })).toEqual([
				"Açougue",
				"Entrada",
			]);
			expect(await list({ storeIds: [storeB] })).toEqual([
				"Açougue",
				"Padaria",
			]);
			expect(kiosks).toHaveLength(5);
		});

		for (const field of KIOSK_SORT_FIELDS) {
			for (const direction of ["asc", "desc"] as const) {
				it(`sorts by ${field}:${direction} and paginates without repeats`, async () => {
					const { org, kiosks } = await seed();
					const sort = { field, direction };
					const sign = direction === "asc" ? 1 : -1;
					const expected = [...kiosks]
						.sort((a, b) => {
							const ra = RANK[field](a);
							const rb = RANK[field](b);
							if (ra !== rb) return sign * (ra < rb ? -1 : 1);
							return sign * (a.id < b.id ? -1 : 1);
						})
						.map((k) => k.id);
					const first = await repos.kiosks.list(org, {}, sort, { limit: 3 });
					expect(first.nextCursor).not.toBeNull();
					const second = await repos.kiosks.list(org, {}, sort, {
						limit: 3,
						cursor: first.nextCursor ?? undefined,
					});
					expect(second.nextCursor).toBeNull();
					expect([...first.items, ...second.items].map((k) => k.id)).toEqual(
						expected,
					);
				});
			}
		}

		it("rejects a cursor of another sort", async () => {
			const { org } = await seed();
			const first = await repos.kiosks.list(
				org,
				{},
				{ field: "name", direction: "asc" },
				{ limit: 2 },
			);
			await expect(
				repos.kiosks.list(
					org,
					{},
					{ field: "createdAt", direction: "asc" },
					{ limit: 2, cursor: first.nextCursor ?? "" },
				),
			).rejects.toMatchObject({ code: "invalid_input" });
		});

		it("lists all by name, counts per status and per store", async () => {
			const { org, storeA, storeB } = await seed();
			expect((await repos.kiosks.listAll(org)).map((k) => k.name)).toEqual([
				"Açougue",
				"Caixa",
				"Entrada",
				"Fundos",
				"Padaria",
			]);
			expect(
				(await repos.kiosks.listAll(org, [storeB])).map((k) => k.name),
			).toEqual(["Açougue", "Padaria"]);
			expect(await repos.kiosks.countByStatus(org)).toEqual({
				pending_activation: 2,
				active: 2,
				inactive: 1,
			});
			expect(await repos.kiosks.countByStatus(randomUUIDv7())).toEqual({
				pending_activation: 0,
				active: 0,
				inactive: 0,
			});
			expect(await repos.kiosks.countByStore(org, storeA)).toBe(3);
			expect(await repos.kiosks.countByStore(org, randomUUIDv7())).toBe(0);
		});

		it("deletes only within the organization", async () => {
			const org = randomUUIDv7();
			const kiosk = await insert(org, "A", 1);
			await repos.kiosks.delete(randomUUIDv7(), kiosk.id);
			expect(await repos.kiosks.findById(org, kiosk.id)).not.toBeNull();
			await repos.kiosks.delete(org, kiosk.id);
			expect(await repos.kiosks.findById(org, kiosk.id)).toBeNull();
		});
	});
}
