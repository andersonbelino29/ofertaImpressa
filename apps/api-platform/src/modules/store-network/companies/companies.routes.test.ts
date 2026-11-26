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

type Company = {
	id: string;
	tradeName: string;
	cnpj: string;
	storeCount: number;
	status: string;
};

beforeAll(async () => {
	member = (await f.joinAs("member@acme.com", "member")).bearer;
});

describe("/v1/companies", () => {
	let id = "";

	it("401 without credentials, 403 for a member creating", async () => {
		expect(
			(await f.send("POST", "/v1/companies", {}, companyBody())).status,
		).toBe(401);
		const res = await f.send("POST", "/v1/companies", member, companyBody());
		expect(res.status).toBe(403);
		await res.json();
	});

	it("creates (201) and refuses the same CNPJ (409 on cnpj)", async () => {
		const res = await f.send("POST", "/v1/companies", owner, companyBody());
		expect(res.status).toBe(201);
		const company = ((await res.json()) as Body<Company>).data;
		id = company.id;
		expect(company).toMatchObject({
			cnpj: "11222333000181",
			storeCount: 0,
			status: "active",
		});
		const dup = await f.send("POST", "/v1/companies", owner, companyBody());
		expect(dup.status).toBe(409);
		expect(((await dup.json()) as Problem).errors?.[0]).toMatchObject({
			path: "cnpj",
		});
	});

	it("400 with errors[] without e-mail and WhatsApp", async () => {
		const res = await f.send(
			"POST",
			"/v1/companies",
			owner,
			companyBody({ email: "", whatsapp: "" }),
		);
		expect(res.status).toBe(400);
		expect(((await res.json()) as Problem).errors?.length).toBeGreaterThan(0);
	});

	it("lists, gets, sums, updates and changes status; members read", async () => {
		const listed = await f.call("/v1/companies?search=central", {
			headers: member,
		});
		expect(
			((await listed.json()) as Body<Company[]>).data.map((c) => c.id),
		).toEqual([id]);
		const got = await f.call(`/v1/companies/${id}`, { headers: owner });
		expect(((await got.json()) as Body<Company>).data.tradeName).toBe(
			"Mercado Central",
		);
		const summary = await f.call("/v1/companies/summary", { headers: owner });
		expect(((await summary.json()) as Body<unknown>).data).toEqual({
			active: 1,
			inactive: 0,
			total: 1,
		});
		const patched = await f.send("PATCH", `/v1/companies/${id}`, owner, {
			tradeName: "Central",
		});
		expect(((await patched.json()) as Body<Company>).data.tradeName).toBe(
			"Central",
		);
		const status = await f.send("POST", `/v1/companies/${id}/status`, owner, {
			status: "inactive",
		});
		expect(((await status.json()) as Body<Company>).data.status).toBe(
			"inactive",
		);
		await (
			await f.send("POST", `/v1/companies/${id}/status`, owner, {
				status: "active",
			})
		).json();
	});

	it("404 for another organization's company, 400 for a bad sort", async () => {
		const other = await f.signUpWithOrg("other@beta.com", "beta");
		const res = await f.call(`/v1/companies/${id}`, { headers: other.bearer });
		expect(res.status).toBe(404);
		await res.json();
		const bad = await f.call("/v1/companies?sort=cnpj:asc", { headers: owner });
		expect(bad.status).toBe(400);
		await bad.json();
	});

	it("deletes only without stores (409, then 204)", async () => {
		const store = await f.send("POST", "/v1/stores", owner, storeBody(id));
		const storeId = ((await store.json()) as Body<{ id: string }>).data.id;
		const blocked = await f.send("DELETE", `/v1/companies/${id}`, owner);
		expect(blocked.status).toBe(409);
		expect(((await blocked.json()) as Problem).fix).toContain("lojas");
		expect(
			(await f.send("DELETE", `/v1/stores/${storeId}`, owner)).status,
		).toBe(204);
		expect((await f.send("DELETE", `/v1/companies/${id}`, owner)).status).toBe(
			204,
		);
	});
});
