import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Problem } from "@offer-hub/http";
import { RecordingEventPublisher } from "@offer-hub/kernel/testing";
import { createUnitOfWork } from "@offer-hub/promotions/infra";
import { createPromotionsModule } from "@offer-hub/promotions/module";
import {
	FakeDescriptionNormalizer,
	FakeReportReader,
	FakeSheetReader,
	FakeStoreLookup,
	FixedClock,
	fakeErpDeps,
	NOW,
	publishInput,
} from "@offer-hub/promotions/testing";
import { createAreaFixture } from "../../../testing/area-fixture";
import { promotionsModule } from "../promotions.module";

type Body<T> = { data: T; meta: { requestId: string } };
type Page<T> = Body<T[]> & {
	meta: {
		page: { limit: number; nextCursor: string | null; hasMore: boolean };
	};
};
type Promotion = {
	id: string;
	storeId: string;
	store: { id: string; name: string } | null;
	groupId: string;
	name: string;
	startsOn: string;
	endsOn: string;
	enabled: boolean;
	disabledAt: string | null;
	status: string;
	itemCount: number;
	items: { position: number; unit: string; priceCents: number }[];
};

const stores = new FakeStoreLookup();
const events = new RecordingEventPublisher();
const erp = fakeErpDeps();
let area: ReturnType<typeof createPromotionsModule>;
const f = await createAreaFixture((t) => {
	area = createPromotionsModule({
		uow: createUnitOfWork(t.db),
		clock: new FixedClock(NOW),
		events,
		stores,
		sheets: new FakeSheetReader(),
		reports: new FakeReportReader(),
		normalizer: new FakeDescriptionNormalizer(),
		...erp,
	});
	return promotionsModule({
		auth: t.auth,
		promotions: area,
	});
});
afterAll(() => f.close());

const owner = f.owner.bearer;
const org = f.owner.organizationId;
const centro = stores.add(org, { name: "Centro" });
const bairro = stores.add(org, { name: "Bairro" });
const fechada = stores.add(org, { name: "Fechada", status: "inactive" });
let member: Record<string, string>;
let other: { bearer: Record<string, string>; organizationId: string };

async function publish(
	overrides: Record<string, unknown> = {},
	bearer: Record<string, string> = owner,
) {
	const res = await f.send(
		"POST",
		"/v1/promotions",
		bearer,
		publishInput([centro.id], overrides),
	);
	expect(res.status).toBe(201);
	return (
		(await res.json()) as Body<{ promotions: Promotion[]; message: string }>
	).data;
}

beforeAll(async () => {
	member = (await f.joinAs("member@acme.com", "member")).bearer;
	other = await f.signUpWithOrg("owner@other.com", "other");
});

describe("POST /v1/promotions", () => {
	it("401 without credentials", async () => {
		const res = await f.send(
			"POST",
			"/v1/promotions",
			{},
			publishInput([centro.id]),
		);
		expect(res.status).toBe(401);
		await res.json();
	});

	it("201 with one promotion per store and the success message", async () => {
		const data = await publish({ storeIds: [centro.id, bairro.id] }, member);
		expect(data.message).toBe("Promoção publicada com sucesso em 2 loja(s).");
		expect(data.promotions.map((p) => p.store?.name)).toEqual([
			"Centro",
			"Bairro",
		]);
		expect(data.promotions[0]?.groupId).toBe(
			data.promotions[1]?.groupId as string,
		);
		expect(data.promotions[0]).toMatchObject({
			status: "active",
			enabled: true,
			disabledAt: null,
			itemCount: 2,
			startsOn: "2026-09-15",
		});
		expect(data.promotions[0]?.items[0]).toMatchObject({
			position: 0,
			unit: "KG",
			priceCents: 7990,
		});
		expect(events.events.at(-1)?.type).toBe("promotion.published");
	});

	it("400 with errors[] in Portuguese", async () => {
		const res = await f.send("POST", "/v1/promotions", owner, {
			...publishInput([]),
			name: "ab",
			startsOn: "2026-09-20",
			endsOn: "2026-09-19",
		});
		expect(res.status).toBe(400);
		const problem = (await res.json()) as Problem;
		expect(problem.errors).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					path: "storeIds",
					message: "Selecione pelo menos uma loja.",
				}),
				expect.objectContaining({ path: "name" }),
			]),
		);
	});

	it("400 on storeIds for an inactive store", async () => {
		const res = await f.send(
			"POST",
			"/v1/promotions",
			owner,
			publishInput([fechada.id]),
		);
		expect(res.status).toBe(400);
		const problem = (await res.json()) as Problem;
		expect(problem.title).toBe("Loja não encontrada ou inativa.");
		expect(problem.errors?.[0]).toMatchObject({
			path: "storeIds",
			code: "inactive",
		});
	});
});

describe("GET /v1/promotions", () => {
	beforeAll(async () => {
		await publish({
			name: "Lista futura",
			startsOn: "2026-09-25",
			endsOn: "2026-09-26",
		});
		await publish({
			name: "Lista vencida",
			startsOn: "2026-09-01",
			endsOn: "2026-09-02",
		});
	});

	it("401 without credentials", async () => {
		const res = await f.call("/v1/promotions");
		expect(res.status).toBe(401);
		await res.json();
	});

	it("lists a tab with the list envelope", async () => {
		const res = await f.call("/v1/promotions?tab=scheduled&search=lista", {
			headers: member,
		});
		expect(res.status).toBe(200);
		const body = (await res.json()) as Page<Promotion>;
		expect(body.data.map((p) => [p.name, p.status, p.store?.name])).toEqual([
			["Lista futura", "scheduled", "Centro"],
		]);
		expect(body.meta.page).toEqual({
			limit: 20,
			nextCursor: null,
			hasMore: false,
		});
		expect(body.data[0]).not.toHaveProperty("items");
	});

	it("filters by store and paginates by name", async () => {
		const first = await f.call(
			`/v1/promotions?storeId=${centro.id}&sort=name:asc&limit=1`,
			{ headers: owner },
		);
		const page = (await first.json()) as Page<Promotion>;
		expect(page.data).toHaveLength(1);
		expect(page.meta.page.hasMore).toBe(true);
		const second = await f.call(
			`/v1/promotions?storeId=${centro.id}&sort=name:asc&limit=1&cursor=${page.meta.page.nextCursor}`,
			{ headers: owner },
		);
		const next = (await second.json()) as Page<Promotion>;
		expect((next.data[0]?.name ?? "") > (page.data[0]?.name ?? "")).toBe(true);
		const inactive = await f.call("/v1/promotions?tab=inactive", {
			headers: owner,
		});
		expect(
			((await inactive.json()) as Page<Promotion>).data.map((p) => p.name),
		).toContain("Lista vencida");
	});

	it.each([
		["tab=archived"],
		["sort=price:asc"],
		["storeId=abc"],
		["cursor=bad"],
	])("400 for %s", async (query) => {
		const res = await f.call(`/v1/promotions?${query}`, { headers: owner });
		expect(res.status).toBe(400);
		expect(((await res.json()) as Problem).code).toBe("invalid_input");
	});

	it("another organization sees nothing", async () => {
		const res = await f.call("/v1/promotions", { headers: other.bearer });
		expect(((await res.json()) as Page<Promotion>).data).toEqual([]);
	});
});

describe("GET /v1/promotions/summary", () => {
	it("counts per tab, optionally per store", async () => {
		const res = await f.call(`/v1/promotions/summary?storeId=${bairro.id}`, {
			headers: member,
		});
		expect(res.status).toBe(200);
		const body = (await res.json()) as Body<Record<string, number>>;
		expect(body.data).toEqual({
			pending: 0,
			active: 1,
			scheduled: 0,
			inactive: 0,
			activeItems: 2,
		});
		const all = await f.call("/v1/promotions/summary", { headers: owner });
		expect(
			((await all.json()) as Body<Record<string, number>>).data.active,
		).toBeGreaterThan(1);
	});

	it("401 without credentials", async () => {
		const res = await f.call("/v1/promotions/summary");
		expect(res.status).toBe(401);
		await res.json();
	});
});

describe("GET /v1/promotions/:id", () => {
	it("200 with items and store; 404 for another organization or unknown id; 400 bad id", async () => {
		const [created] = (await publish()).promotions;
		const res = await f.call(`/v1/promotions/${created?.id}`, {
			headers: member,
		});
		expect(res.status).toBe(200);
		const body = (await res.json()) as Body<Promotion>;
		expect(body.data.items).toHaveLength(2);
		expect(body.data.store).toEqual({ id: centro.id, name: "Centro" });

		const foreign = await f.call(`/v1/promotions/${created?.id}`, {
			headers: other.bearer,
		});
		expect(foreign.status).toBe(404);
		expect(((await foreign.json()) as Problem).code).toBe("not_found");
		const unknown = await f.call(
			"/v1/promotions/0190a000-0000-7000-8000-000000000999",
			{ headers: owner },
		);
		expect(unknown.status).toBe(404);
		await unknown.json();
		const bad = await f.call("/v1/promotions/nope", { headers: owner });
		expect(bad.status).toBe(400);
		await bad.json();
	});
});

describe("PATCH /v1/promotions/:id", () => {
	const change = (overrides: Record<string, unknown> = {}) => ({
		name: "Editada",
		startsOn: "2026-09-16",
		endsOn: "2026-09-18",
		items: [
			{
				description: "Picanha",
				category: "acougue",
				priceCents: 6990,
				unit: "kg",
			},
		],
		...overrides,
	});

	it("saves and replicates, with the message", async () => {
		const [created] = (await publish()).promotions;
		const res = await f.send(
			"PATCH",
			`/v1/promotions/${created?.id}`,
			member,
			change({
				replicateToStoreIds: [bairro.id],
			}),
		);
		expect(res.status).toBe(200);
		const body = (await res.json()) as Body<{
			promotion: Promotion;
			stores: number;
			message: string;
		}>;
		expect(body.data.message).toBe(
			"Oferta salva em 2 loja(s). A oferta original é mantida.",
		);
		expect(body.data.stores).toBe(2);
		expect(body.data.promotion).toMatchObject({
			id: created?.id,
			name: "Editada",
			itemCount: 1,
		});
		const copies = await f.call(
			`/v1/promotions?storeId=${bairro.id}&search=Editada`,
			{ headers: owner },
		);
		const list = ((await copies.json()) as Page<Promotion>).data;
		expect(list).toHaveLength(1);
		expect(list[0]?.groupId).toBe(created?.groupId as string);
	});

	it("400, 404 and 401", async () => {
		const [created] = (await publish()).promotions;
		const bad = await f.send(
			"PATCH",
			`/v1/promotions/${created?.id}`,
			owner,
			change({ items: [] }),
		);
		expect(bad.status).toBe(400);
		expect(((await bad.json()) as Problem).errors?.[0]?.message).toBe(
			"Inclua pelo menos um item.",
		);
		const foreign = await f.send(
			"PATCH",
			`/v1/promotions/${created?.id}`,
			other.bearer,
			change(),
		);
		expect(foreign.status).toBe(404);
		await foreign.json();
		const anonymous = await f.send(
			"PATCH",
			`/v1/promotions/${created?.id}`,
			{},
			change(),
		);
		expect(anonymous.status).toBe(401);
		await anonymous.json();
	});
});

describe("approve", () => {
	it("401 without credentials, 200 for pending, 409 when already approved", async () => {
		await area.erp.saveConnection(org, {
			baseUrl: "https://erp.example.com/api",
			username: "user",
			password: "secret",
			storeCodes: [{ storeId: centro.id, code: "1" }],
		});
		erp.erpClient.promotions = [
			{
				code: "91",
				name: "PROMO FIM DE SEMANA",
				startsOn: "2026-09-16",
				endsOn: "2026-09-20",
				storeCodes: ["1"],
				items: [
					{
						productCode: "10",
						prices: [
							{
								storeCode: "1",
								basePrice: 10,
								promoPrice: 8,
								discountPercent: 0,
								packPrice: null,
							},
						],
					},
				],
			},
		];
		erp.erpClient.products = new Map([
			[
				"10",
				{
					code: "10",
					description: "ARROZ",
					unit: "UN",
					department: "MERCEARIA",
					gtin: null,
				},
			],
		]);
		await area.sync.syncOrganization(org);
		const [pending] = (
			await area.promotions.list(
				org,
				{ tab: "pending" },
				{ field: "createdAt", direction: "asc" },
				{ limit: 10 },
			)
		).items;

		const anonymous = await f.send(
			"POST",
			`/v1/promotions/${pending?.id}/approve`,
			{},
		);
		expect(anonymous.status).toBe(401);

		const approved = await f.send(
			"POST",
			`/v1/promotions/${pending?.id}/approve`,
			member,
		);
		expect(approved.status).toBe(200);
		const body = (await approved.json()) as Body<{
			promotions: Promotion[];
			message: string;
		}>;
		expect(body.data.promotions[0]).toMatchObject({
			enabled: true,
			status: "active",
		});
		expect(body.data.message).toContain("aprovada");

		const conflict = await f.send(
			"POST",
			`/v1/promotions/${pending?.id}/approve`,
			owner,
		);
		expect(conflict.status).toBe(409);
	});
});

describe("disable, enable and delete", () => {
	it("inactivates and reactivates with new dates", async () => {
		const [created] = (await publish()).promotions;
		const disabled = await f.send(
			"POST",
			`/v1/promotions/${created?.id}/disable`,
			member,
		);
		expect(disabled.status).toBe(200);
		const body = (await disabled.json()) as Body<Promotion>;
		expect(body.data).toMatchObject({ enabled: false, status: "inactive" });
		expect(body.data.disabledAt).toBeString();

		const invalid = await f.send(
			"POST",
			`/v1/promotions/${created?.id}/enable`,
			member,
			{
				startsOn: "2026-09-20",
				endsOn: "2026-09-19",
			},
		);
		expect(invalid.status).toBe(400);
		expect(((await invalid.json()) as Problem).errors?.[0]).toMatchObject({
			path: "endsOn",
			message: "A data final não pode ser anterior à inicial.",
		});

		const enabled = await f.send(
			"POST",
			`/v1/promotions/${created?.id}/enable`,
			member,
			{
				startsOn: "2026-09-17",
				endsOn: "2026-09-19",
			},
		);
		expect(enabled.status).toBe(200);
		expect(((await enabled.json()) as Body<Promotion>).data).toMatchObject({
			enabled: true,
			status: "scheduled",
			disabledAt: null,
		});
	});

	it("404 on another organization's promotion", async () => {
		const [created] = (await publish()).promotions;
		for (const path of ["disable", "enable"]) {
			const res = await f.send(
				"POST",
				`/v1/promotions/${created?.id}/${path}`,
				other.bearer,
				{
					startsOn: "2026-09-17",
					endsOn: "2026-09-19",
				},
			);
			expect(res.status).toBe(404);
			await res.json();
		}
	});

	it("deletes: 403 for a member, 204 for the owner, then 404", async () => {
		const [created] = (await publish()).promotions;
		const forbidden = await f.send(
			"DELETE",
			`/v1/promotions/${created?.id}`,
			member,
		);
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const deleted = await f.send(
			"DELETE",
			`/v1/promotions/${created?.id}`,
			owner,
		);
		expect(deleted.status).toBe(204);
		await deleted.text();
		const again = await f.send(
			"DELETE",
			`/v1/promotions/${created?.id}`,
			owner,
		);
		expect(again.status).toBe(404);
		await again.json();
	});
});
