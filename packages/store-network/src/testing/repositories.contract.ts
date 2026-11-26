import { beforeAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import type { NewCompany } from "../core/companies/company";
import type { StoreNetworkRepositories } from "../core/ports";
import { DEFAULT_OPENING_HOURS } from "../core/stores/opening-hours";
import type { NewStore } from "../core/stores/store";
import { cnpjFor } from "./fixtures";

const BASE = Date.parse("2026-10-01T12:00:00.000Z");

const company = (
	organizationId: string,
	n: number,
	tradeName: string,
): NewCompany => ({
	organizationId,
	legalName: `${tradeName} Ltda`,
	tradeName,
	cnpj: cnpjFor(n),
	email: `c${n}@acme.com`,
	whatsapp: "48999991234",
	phone: null,
	zipCode: null,
	street: null,
	number: null,
	complement: null,
	neighborhood: null,
	city: null,
	state: null,
	status: n % 3 === 0 ? "inactive" : "active",
	createdAt: new Date(BASE + n * 1000),
	updatedAt: new Date(BASE + n * 1000),
});

const store = (
	organizationId: string,
	companyId: string,
	n: number,
	name: string,
	status: "active" | "inactive" = "active",
): NewStore => ({
	organizationId,
	companyId,
	name,
	legalName: `${name} Ltda`,
	slug: name.toLowerCase().replace(/\s+/g, "-"),
	cnpj: n % 2 === 0 ? cnpjFor(500 + n) : null,
	phone: null,
	whatsapp: null,
	zipCode: null,
	street: null,
	number: null,
	complement: null,
	neighborhood: null,
	city: n % 2 === 0 ? "Joinville" : "Blumenau",
	state: "SC",
	logoUrl: null,
	primaryColor: "#078738",
	secondaryColor: "#0bb34b",
	openingHours: DEFAULT_OPENING_HOURS,
	timezone: "America/Sao_Paulo",
	status,
	createdAt: new Date(BASE + n * 1000),
	updatedAt: new Date(BASE + n * 1000),
});

/** Same behavior for the in-memory fake and Postgres (PGlite). */
export function repositoriesContract(
	name: string,
	setup: () => Promise<StoreNetworkRepositories>,
	part: "companies" | "stores" | "all" = "all",
) {
	// a part that is not asked for is simply not registered (no skipped tests)
	const only = (which: "companies" | "stores") =>
		part === "all" || part === which
			? it
			: (_title: string, _fn: () => Promise<void>) => {};
	describe(`store-network repositories: ${part} (${name})`, () => {
		let repos: StoreNetworkRepositories;
		const org = randomUUIDv7();
		const other = randomUUIDv7();
		let companyA: string;
		let companyB: string;

		beforeAll(async () => {
			repos = await setup();
			companyA = (await repos.companies.insert(company(org, 1, "Alfa"))).id;
			companyB = (await repos.companies.insert(company(org, 3, "Beta"))).id;
			const otherCompany = (
				await repos.companies.insert(company(other, 2, "Gama"))
			).id;
			const names = ["Loja A", "Loja B", "Loja C", "Loja D", "Loja E"];
			for (const [i, n] of names.entries()) {
				await repos.stores.insert(
					store(
						org,
						i < 3 ? companyA : companyB,
						i + 1,
						n,
						i === 4 ? "inactive" : "active",
					),
				);
			}
			await repos.stores.insert(store(other, otherCompany, 9, "Outra"));
		});

		only("companies")(
			"finds companies by id and CNPJ, with store counts, only in the organization",
			async () => {
				const found = await repos.companies.findById(org, companyA);
				expect(found).toMatchObject({ tradeName: "Alfa", storeCount: 3 });
				expect(await repos.companies.findById(other, companyA)).toBeNull();
				expect((await repos.companies.findByCnpj(org, cnpjFor(1)))?.id).toBe(
					companyA,
				);
				expect(await repos.companies.findByCnpj(other, cnpjFor(1))).toBeNull();
			},
		);

		only("companies")(
			"lists companies with search, status, sort and pagination",
			async () => {
				const all = await repos.companies.list(
					org,
					{},
					{ field: "tradeName", direction: "asc" },
					{ limit: 1 },
				);
				expect(all.items.map((c) => c.tradeName)).toEqual(["Alfa"]);
				const next = await repos.companies.list(
					org,
					{},
					{ field: "tradeName", direction: "asc" },
					{ limit: 1, cursor: all.nextCursor ?? undefined },
				);
				expect(next.items.map((c) => c.tradeName)).toEqual(["Beta"]);
				expect(next.nextCursor).toBeNull();
				const byLegal = await repos.companies.list(
					org,
					{},
					{ field: "legalName", direction: "desc" },
					{ limit: 10 },
				);
				expect(byLegal.items.map((c) => c.tradeName)).toEqual(["Beta", "Alfa"]);
				const byCnpj = await repos.companies.list(
					org,
					{ search: cnpjFor(3).slice(0, 8) },
					{ field: "createdAt", direction: "desc" },
					{ limit: 10 },
				);
				expect(byCnpj.items.map((c) => c.tradeName)).toEqual(["Beta"]);
				const inactive = await repos.companies.list(
					org,
					{ status: ["inactive"], search: "be" },
					{ field: "createdAt", direction: "asc" },
					{ limit: 10 },
				);
				expect(inactive.items.map((c) => c.tradeName)).toEqual(["Beta"]);
				expect(await repos.companies.countByStatus(org)).toEqual({
					active: 1,
					inactive: 1,
				});
			},
		);

		only("companies")(
			"updates and deletes companies of the organization only",
			async () => {
				const created = await repos.companies.insert(company(org, 7, "Delta"));
				expect(
					(
						await repos.companies.update(org, created.id, {
							tradeName: "Delta 2",
						})
					).tradeName,
				).toBe("Delta 2");
				await expect(
					repos.companies.update(other, created.id, { tradeName: "x" }),
				).rejects.toMatchObject({ code: "not_found" });
				await repos.companies.delete(other, created.id);
				expect(await repos.companies.findById(org, created.id)).not.toBeNull();
				await repos.companies.delete(org, created.id);
				expect(await repos.companies.findById(org, created.id)).toBeNull();
			},
		);

		only("companies")(
			"refuses a duplicated company CNPJ with a field conflict",
			async () => {
				await expect(
					repos.companies.insert(company(org, 1, "Copia")),
				).rejects.toMatchObject({
					code: "conflict",
					errors: [{ path: "cnpj" }],
				});
			},
		);

		only("stores")(
			"finds stores with the company name, by ids and by CNPJ",
			async () => {
				const page = await repos.stores.list(
					org,
					{},
					{ field: "name", direction: "asc" },
					{ limit: 10 },
				);
				expect(page.items.map((s) => s.name)).toEqual([
					"Loja A",
					"Loja B",
					"Loja C",
					"Loja D",
					"Loja E",
				]);
				const first = page.items[0];
				expect(first?.companyName).toBe("Alfa");
				expect((await repos.stores.findById(org, first?.id ?? ""))?.name).toBe(
					"Loja A",
				);
				expect(await repos.stores.findById(other, first?.id ?? "")).toBeNull();
				const many = await repos.stores.findManyByIds(org, [
					first?.id ?? "",
					page.items[1]?.id ?? "",
				]);
				expect(many.map((s) => s.name).sort()).toEqual(["Loja A", "Loja B"]);
				expect(await repos.stores.findManyByIds(org, [])).toEqual([]);
				expect((await repos.stores.findByCnpj(org, cnpjFor(502)))?.name).toBe(
					"Loja B",
				);
			},
		);

		only("stores")(
			"filters stores by search, status and company; sorts and paginates",
			async () => {
				const list = (
					filter: object,
					sort: object,
					limit = 10,
					cursor?: string,
				) => repos.stores.list(org, filter, sort as never, { limit, cursor });
				const names = async (filter: object, sort: object) =>
					(await list(filter, sort)).items.map((s) => s.name);
				expect(
					await names(
						{ search: "joinville" },
						{ field: "name", direction: "asc" },
					),
				).toEqual(["Loja B", "Loja D"]);
				expect(
					await names(
						{ status: ["inactive"] },
						{ field: "name", direction: "asc" },
					),
				).toEqual(["Loja E"]);
				expect(
					await names(
						{ companyIds: [companyB] },
						{ field: "createdAt", direction: "desc" },
					),
				).toEqual(["Loja E", "Loja D"]);
				expect(
					(await names({}, { field: "status", direction: "desc" }))[0],
				).toBe("Loja E");
				const one = await list({}, { field: "createdAt", direction: "asc" }, 3);
				const two = await list(
					{},
					{ field: "createdAt", direction: "asc" },
					3,
					one.nextCursor ?? undefined,
				);
				expect([...one.items, ...two.items].map((s) => s.name)).toEqual([
					"Loja A",
					"Loja B",
					"Loja C",
					"Loja D",
					"Loja E",
				]);
				expect(two.nextCursor).toBeNull();
			},
		);

		only("stores")(
			"counts stores per status and per company, lists slugs",
			async () => {
				expect(await repos.stores.countByStatus(org)).toEqual({
					active: 4,
					inactive: 1,
				});
				expect(await repos.stores.countByCompany(org, companyA)).toBe(3);
				expect(await repos.stores.countByCompany(other, companyB)).toBe(0);
				expect((await repos.stores.slugsLike(org, "loja")).sort()).toEqual([
					"loja-a",
					"loja-b",
					"loja-c",
					"loja-d",
					"loja-e",
				]);
				expect(await repos.stores.slugsLike(org, "nada")).toEqual([]);
			},
		);

		only("stores")(
			"updates and deletes stores of the organization only; slug conflicts point at the name",
			async () => {
				const created = await repos.stores.insert(
					store(org, companyA, 20, "Loja Z"),
				);
				expect(
					(await repos.stores.update(org, created.id, { city: "Itajaí" })).city,
				).toBe("Itajaí");
				await expect(
					repos.stores.update(other, created.id, { city: "x" }),
				).rejects.toMatchObject({ code: "not_found" });
				await expect(
					repos.stores.insert(store(org, companyA, 21, "Loja Z")),
				).rejects.toMatchObject({
					code: "conflict",
					errors: [{ path: "name" }],
				});
				await repos.stores.delete(org, created.id);
				expect(await repos.stores.findById(org, created.id)).toBeNull();
			},
		);
	});
}
