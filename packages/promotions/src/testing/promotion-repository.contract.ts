import { beforeAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import type { PromotionSort, PromotionsRepositories } from "../core/ports";
import { PROMOTION_SORT_FIELDS } from "../core/ports";
import type {
	NewPromotion,
	PromotionItem,
	PromotionListItem,
} from "../core/promotions/promotion";

const BASE_TIME = Date.parse("2026-09-01T12:00:00.000Z");
const TODAY = "2026-09-16";

export const contractItem = (
	position: number,
	overrides: Partial<PromotionItem> = {},
): PromotionItem => ({
	position,
	sku: `SKU-${position}`,
	originalDescription: `ITEM ${position}`,
	description: `Item ${position}`,
	category: "mercearia",
	priceCents: 100 + position,
	unit: "UN",
	...overrides,
});

/** Same behavior for the in-memory fake and the Drizzle repository. */
export function promotionRepositoryContract(
	name: string,
	setup: () => Promise<PromotionsRepositories>,
) {
	describe(`PromotionRepository contract (${name})`, () => {
		let repos: PromotionsRepositories;
		beforeAll(async () => {
			repos = await setup();
		});

		const promotion = (
			org: string,
			n: number,
			overrides: Partial<NewPromotion> = {},
		): NewPromotion => ({
			organizationId: org,
			storeId: randomUUIDv7(),
			groupId: randomUUIDv7(),
			name: `Oferta ${String(n).padStart(2, "0")}`,
			startsOn: "2026-09-10",
			endsOn: "2026-09-20",
			enabled: true,
			disabledAt: null,
			source: "manual",
			externalCode: null,
			approval: "approved",
			createdAt: new Date(BASE_TIME + n * 1000),
			updatedAt: new Date(BASE_TIME + n * 1000),
			...overrides,
		});

		it("inserts and reads a promotion with its items in position order", async () => {
			const org = randomUUIDv7();
			const created = await repos.promotions.insert(promotion(org, 1), [
				contractItem(1, { sku: null, originalDescription: null }),
				contractItem(0, { category: "frios_laticinios", unit: "KG" }),
			]);
			expect(created.id).toBeString();
			const found = await repos.promotions.findById(org, created.id);
			expect(found).toMatchObject({
				organizationId: org,
				name: "Oferta 01",
				startsOn: "2026-09-10",
				endsOn: "2026-09-20",
				enabled: true,
				disabledAt: null,
				source: "manual",
			});
			expect(found?.createdAt).toEqual(new Date(BASE_TIME + 1000));
			expect(found?.items).toEqual([
				contractItem(0, { category: "frios_laticinios", unit: "KG" }),
				contractItem(1, { sku: null, originalDescription: null }),
			]);
		});

		it("does not find another organization's promotion", async () => {
			const org = randomUUIDv7();
			const created = await repos.promotions.insert(promotion(org, 1), [
				contractItem(0),
			]);
			expect(
				await repos.promotions.findById(randomUUIDv7(), created.id),
			).toBeNull();
			expect(await repos.promotions.findById(org, randomUUIDv7())).toBeNull();
		});

		it("finds the copy of a group in a store", async () => {
			const org = randomUUIDv7();
			const groupId = randomUUIDv7();
			const storeId = randomUUIDv7();
			const created = await repos.promotions.insert(
				promotion(org, 1, { groupId, storeId }),
				[contractItem(0)],
			);
			const copy = await repos.promotions.findInGroup(org, groupId, storeId);
			expect(copy?.id).toBe(created.id);
			expect(copy).not.toHaveProperty("items");
			expect(
				await repos.promotions.findInGroup(org, groupId, randomUUIDv7()),
			).toBeNull();
			expect(
				await repos.promotions.findInGroup(randomUUIDv7(), groupId, storeId),
			).toBeNull();
		});

		it("updates fields and replaces every item", async () => {
			const org = randomUUIDv7();
			const created = await repos.promotions.insert(promotion(org, 1), [
				contractItem(0),
				contractItem(1),
				contractItem(2),
			]);
			const disabledAt = new Date(BASE_TIME + 60_000);
			const updated = await repos.promotions.update(
				org,
				created.id,
				{ name: "Nova", enabled: false, disabledAt, endsOn: "2026-09-30" },
				[contractItem(0, { description: "Trocado", priceCents: 999 })],
			);
			expect(updated).toMatchObject({
				name: "Nova",
				enabled: false,
				endsOn: "2026-09-30",
			});
			expect(updated.disabledAt).toEqual(disabledAt);
			expect(updated.items).toEqual([
				contractItem(0, { description: "Trocado", priceCents: 999 }),
			]);
			expect(
				(await repos.promotions.findById(org, created.id))?.items,
			).toHaveLength(1);
		});

		it("keeps the items when the update has none", async () => {
			const org = randomUUIDv7();
			const created = await repos.promotions.insert(promotion(org, 1), [
				contractItem(0),
				contractItem(1),
			]);
			const updated = await repos.promotions.update(org, created.id, {
				enabled: true,
				disabledAt: null,
			});
			expect(updated.items).toHaveLength(2);
		});

		it("fails to update a promotion of another organization", async () => {
			const org = randomUUIDv7();
			const created = await repos.promotions.insert(promotion(org, 1), [
				contractItem(0),
			]);
			await expect(
				repos.promotions.update(randomUUIDv7(), created.id, { name: "X" }),
			).rejects.toMatchObject({ code: "not_found" });
			expect((await repos.promotions.findById(org, created.id))?.name).toBe(
				"Oferta 01",
			);
		});

		it("deletes only within the organization", async () => {
			const org = randomUUIDv7();
			const created = await repos.promotions.insert(promotion(org, 1), [
				contractItem(0),
			]);
			await repos.promotions.delete(randomUUIDv7(), created.id);
			expect(await repos.promotions.findById(org, created.id)).not.toBeNull();
			await repos.promotions.delete(org, created.id);
			expect(await repos.promotions.findById(org, created.id)).toBeNull();
		});

		describe("list, counts and active offers", () => {
			const org = randomUUIDv7();
			const storeA = randomUUIDv7();
			const storeB = randomUUIDv7();
			const ids: Record<string, string> = {};
			const id = (key: string) => ids[key] ?? "missing";

			beforeAll(async () => {
				const rows: [string, Partial<NewPromotion>, number][] = [
					["activeA", { storeId: storeA, name: "Açougue da semana" }, 2],
					["activeB", { storeId: storeB, name: "Bebidas geladas" }, 3],
					[
						"scheduled",
						{
							storeId: storeA,
							name: "Churrasco",
							startsOn: "2026-09-17",
							endsOn: "2026-09-30",
						},
						1,
					],
					[
						"expired",
						{
							storeId: storeA,
							name: "Dia das mães",
							startsOn: "2026-05-01",
							endsOn: "2026-09-15",
						},
						1,
					],
					[
						"disabled",
						{
							storeId: storeB,
							name: "Feira",
							enabled: false,
							disabledAt: new Date(BASE_TIME),
						},
						4,
					],
					[
						"startsToday",
						{
							storeId: storeA,
							name: "Hortifruti",
							startsOn: TODAY,
							endsOn: TODAY,
						},
						1,
					],
				];
				let n = 0;
				for (const [key, overrides, items] of rows) {
					n += 1;
					const created = await repos.promotions.insert(
						promotion(org, n, overrides),
						Array.from({ length: items }, (_, i) => contractItem(i)),
					);
					ids[key] = created.id;
				}
				await repos.promotions.insert(
					promotion(randomUUIDv7(), 99, { storeId: storeA }),
					[contractItem(0)],
				);
			});

			const listIds = async (
				filter: Parameters<typeof repos.promotions.list>[1],
				sort: PromotionSort = { field: "createdAt", direction: "asc" },
			) =>
				(
					await repos.promotions.list(org, filter, TODAY, sort, { limit: 50 })
				).items.map((p) => p.id);

			it("filters by tab on the given day", async () => {
				expect(await listIds({ tab: "active" })).toEqual([
					id("activeA"),
					id("activeB"),
					id("startsToday"),
				]);
				expect(await listIds({ tab: "scheduled" })).toEqual([id("scheduled")]);
				expect(await listIds({ tab: "inactive" })).toEqual([
					id("expired"),
					id("disabled"),
				]);
			});

			it("filters by stores and by name", async () => {
				expect(await listIds({ storeIds: [storeB] })).toEqual([
					id("activeB"),
					id("disabled"),
				]);
				expect(await listIds({ search: "bebidas" })).toEqual([id("activeB")]);
				expect(await listIds({ search: "AÇOUGUE" })).toEqual([id("activeA")]);
				expect(await listIds({ search: "100%" })).toEqual([]);
				expect(
					await listIds({ tab: "active", storeIds: [storeA], search: "horti" }),
				).toEqual([id("startsToday")]);
			});

			it("counts the items of each promotion", async () => {
				const page = await repos.promotions.list(
					org,
					{ storeIds: [storeB] },
					TODAY,
					{
						field: "createdAt",
						direction: "asc",
					},
					{ limit: 10 },
				);
				expect(page.items.map((p: PromotionListItem) => p.itemCount)).toEqual([
					3, 4,
				]);
				expect(page.items[0]).not.toHaveProperty("items");
			});

			for (const field of PROMOTION_SORT_FIELDS) {
				for (const direction of ["asc", "desc"] as const) {
					it(`sorts by ${field}:${direction} and paginates without repeats`, async () => {
						const sort = { field, direction };
						const all = await repos.promotions.list(org, {}, TODAY, sort, {
							limit: 50,
						});
						expect(all.items).toHaveLength(6);
						const values = all.items.map((p) =>
							field === "createdAt" ? p.createdAt.toISOString() : p[field],
						);
						const expected = [...values].sort((a, b) =>
							direction === "asc"
								? a < b
									? -1
									: a > b
										? 1
										: 0
								: a < b
									? 1
									: a > b
										? -1
										: 0,
						);
						expect(values).toEqual(expected);

						const first = await repos.promotions.list(org, {}, TODAY, sort, {
							limit: 4,
						});
						expect(first.items).toHaveLength(4);
						expect(first.nextCursor).not.toBeNull();
						const second = await repos.promotions.list(org, {}, TODAY, sort, {
							limit: 4,
							cursor: first.nextCursor ?? undefined,
						});
						expect(second.items).toHaveLength(2);
						expect(second.nextCursor).toBeNull();
						expect([...first.items, ...second.items].map((p) => p.id)).toEqual(
							all.items.map((p) => p.id),
						);
					});
				}
			}

			it("rejects a cursor of another sort", async () => {
				const first = await repos.promotions.list(
					org,
					{},
					TODAY,
					{ field: "name", direction: "asc" },
					{ limit: 1 },
				);
				await expect(
					repos.promotions.list(
						org,
						{},
						TODAY,
						{ field: "createdAt", direction: "asc" },
						{
							limit: 1,
							cursor: first.nextCursor ?? undefined,
						},
					),
				).rejects.toMatchObject({ code: "invalid_input" });
			});

			it("counts promotions per tab and the active items", async () => {
				expect(await repos.promotions.counts(org, TODAY)).toEqual({
					pending: 0,
					active: 3,
					scheduled: 1,
					inactive: 2,
					activeItems: 6,
				});
				expect(await repos.promotions.counts(org, TODAY, [storeA])).toEqual({
					pending: 0,
					active: 2,
					scheduled: 1,
					inactive: 1,
					activeItems: 3,
				});
				expect(await repos.promotions.counts(randomUUIDv7(), TODAY)).toEqual({
					pending: 0,
					active: 0,
					scheduled: 0,
					inactive: 0,
					activeItems: 0,
				});
			});

			it("lists the active promotions of stores on a date, oldest first", async () => {
				const active = await repos.promotions.activeOn(org, [storeA], TODAY);
				expect(active.map((p) => p.id)).toEqual([
					id("activeA"),
					id("startsToday"),
				]);
				expect(active[0]?.items.map((i) => i.position)).toEqual([0, 1]);
				const tomorrow = await repos.promotions.activeOn(
					org,
					[storeA, storeB],
					"2026-09-17",
				);
				expect(tomorrow.map((p) => p.id)).toEqual([
					id("activeA"),
					id("activeB"),
					id("scheduled"),
				]);
				expect(await repos.promotions.activeOn(org, [], TODAY)).toEqual([]);
			});

			it("counts every promotion of a store", async () => {
				expect(await repos.promotions.countByStore(org, storeA)).toBe(4);
				expect(await repos.promotions.countByStore(org, storeB)).toBe(2);
				expect(await repos.promotions.countByStore(org, randomUUIDv7())).toBe(
					0,
				);
			});

			it("finds by external code and lists a group", async () => {
				const groupId = randomUUIDv7();
				const first = await repos.promotions.insert(
					promotion(org, 90, {
						storeId: storeA,
						groupId,
						externalCode: "SYS-1",
						approval: "pending",
						enabled: false,
					}),
					[contractItem(0)],
				);
				await repos.promotions.insert(
					promotion(org, 91, {
						storeId: storeB,
						groupId,
						externalCode: "SYS-1",
						approval: "pending",
						enabled: false,
					}),
					[contractItem(0)],
				);
				expect(
					await repos.promotions.findByExternalCode(org, storeA, "SYS-1"),
				).toMatchObject({ id: first.id, externalCode: "SYS-1" });
				expect(
					await repos.promotions.findByExternalCode(org, storeA, "missing"),
				).toBeNull();
				const group = await repos.promotions.listByGroup(org, groupId);
				expect(group.map((p) => p.storeId).sort()).toEqual(
					[storeA, storeB].sort(),
				);
			});
		});
	});
}
