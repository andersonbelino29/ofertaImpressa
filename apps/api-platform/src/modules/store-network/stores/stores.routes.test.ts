import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Problem } from "@offer-hub/http";
import {
	type Body,
	companyBody,
	createStoreNetworkFixture,
	storeBody,
} from "../store-network.fixture";

const f = await createStoreNetworkFixture();
afterAll(() => f.close());
const owner = f.owner.bearer;
let member: Record<string, string>;
let companyId = "";

type Store = {
	id: string;
	name: string;
	slug: string;
	status: string;
	companyName: string;
	openingHours: { open: boolean }[];
};
type Page = Body<Store[]> & {
	meta: { page: { nextCursor: string | null; hasMore: boolean } };
};

beforeAll(async () => {
	member = (await f.joinAs("member@acme.com", "member")).bearer;
	const res = await f.send("POST", "/v1/companies", owner, companyBody());
	companyId = ((await res.json()) as Body<{ id: string }>).data.id;
});

const create = async (overrides: Record<string, unknown> = {}) => {
	const res = await f.send(
		"POST",
		"/v1/stores",
		owner,
		storeBody(companyId, overrides),
	);
	expect(res.status).toBe(201);
	return ((await res.json()) as Body<Store>).data;
};

describe("/v1/stores", () => {
	it("401 without credentials, 403 for a member creating, 400 for an unknown company", async () => {
		expect(
			(await f.send("POST", "/v1/stores", {}, storeBody(companyId))).status,
		).toBe(401);
		const forbidden = await f.send(
			"POST",
			"/v1/stores",
			member,
			storeBody(companyId),
		);
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const unknown = await f.send(
			"POST",
			"/v1/stores",
			owner,
			storeBody("0190a000-0000-7000-8000-000000000999"),
		);
		expect(unknown.status).toBe(400);
		expect(((await unknown.json()) as Problem).errors?.[0]).toMatchObject({
			path: "companyId",
		});
	});

	it("creates with slug and defaults; lists for the pickers; paginates", async () => {
		const a = await create({ name: "Loja A" });
		await Bun.sleep(2);
		await create({ name: "Loja B" });
		await Bun.sleep(2);
		const c = await create({ name: "Loja C" });
		expect(a).toMatchObject({
			slug: "loja-a",
			companyName: "Mercado Central",
			status: "active",
		});
		await (
			await f.send("POST", `/v1/stores/${c.id}/status`, owner, {
				status: "inactive",
			})
		).json();
		const picker = await f.call(
			"/v1/stores?status=active&limit=100&sort=name:asc",
			{ headers: member },
		);
		expect(((await picker.json()) as Page).data.map((s) => s.name)).toEqual([
			"Loja A",
			"Loja B",
		]);
		const first = (await (
			await f.call("/v1/stores?limit=2&sort=createdAt:desc", { headers: owner })
		).json()) as Page;
		expect(first.data.map((s) => s.name)).toEqual(["Loja C", "Loja B"]);
		const second = (await (
			await f.call(
				`/v1/stores?limit=2&sort=createdAt:desc&cursor=${first.meta.page.nextCursor}`,
				{ headers: owner },
			)
		).json()) as Page;
		expect(second.data.map((s) => s.name)).toEqual(["Loja A"]);
		expect(second.meta.page.hasMore).toBe(false);
		const summary = await f.call("/v1/stores/summary", { headers: owner });
		expect(((await summary.json()) as Body<unknown>).data).toEqual({
			active: 2,
			inactive: 1,
			total: 3,
		});
	});

	it("updates, replaces opening hours (400 for a bad range) and exports CSV", async () => {
		const store = await create({ name: "Loja Horario" });
		const patched = await f.send("PATCH", `/v1/stores/${store.id}`, owner, {
			primaryColor: "#123456",
		});
		expect(patched.status).toBe(200);
		await patched.json();
		const hours = await f.send(
			"PUT",
			`/v1/stores/${store.id}/opening-hours`,
			owner,
			{
				openingHours: [{ weekday: 0, open: true, from: "09:00", to: "18:00" }],
			},
		);
		expect(
			((await hours.json()) as Body<Store>).data.openingHours[1]?.open,
		).toBe(false);
		const bad = await f.send(
			"PUT",
			`/v1/stores/${store.id}/opening-hours`,
			owner,
			{
				openingHours: [{ weekday: 0, open: true, from: "18:00", to: "09:00" }],
			},
		);
		expect(bad.status).toBe(400);
		expect(((await bad.json()) as Problem).errors?.[0]?.message).toBe(
			"Informe abertura anterior ao fechamento para cada dia aberto.",
		);
		const csv = await f.call("/v1/stores/export.csv?search=horario", {
			headers: owner,
		});
		expect(csv.headers.get("content-type")).toContain("text/csv");
		const text = await csv.text();
		expect(text).toContain("nome_fantasia;razao_social");
		expect(text).toContain("Loja Horario");
	});

	it("404 for another organization's store; 409 when the store has references", async () => {
		const store = await create({ name: "Loja Ref" });
		const other = await f.signUpWithOrg("other@beta.com", "beta");
		const res = await f.call(`/v1/stores/${store.id}`, {
			headers: other.bearer,
		});
		expect(res.status).toBe(404);
		await res.json();
		f.references.set(store.id, 3);
		const blocked = await f.send("DELETE", `/v1/stores/${store.id}`, owner);
		expect(blocked.status).toBe(409);
		expect(((await blocked.json()) as Problem).fix).toBe(
			"Inative a loja: ela mantém o histórico.",
		);
		const memberDelete = await f.send(
			"DELETE",
			`/v1/stores/${store.id}`,
			member,
		);
		expect(memberDelete.status).toBe(403);
		await memberDelete.json();
	});
});
