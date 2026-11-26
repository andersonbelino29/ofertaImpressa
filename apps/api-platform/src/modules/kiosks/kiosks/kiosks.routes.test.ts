import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Problem } from "@offer-hub/http";
import { randomUUIDv7 } from "bun";
import { type Body, createKiosksFixture } from "../testing/kiosks-fixture";

const f = await createKiosksFixture("kiosks-routes");
afterAll(() => f.db.close());

type KioskItem = {
	id: string;
	name: string;
	status: string;
	code: string | null;
	storeId: string;
	paperWidth: number;
	licensePlan: string | null;
	lastSeenAt: string | null;
};
type Page = Body<KioskItem[]> & {
	meta: {
		page: { limit: number; nextCursor: string | null; hasMore: boolean };
	};
};

const owner = f.owner.bearer;
let member: Record<string, string>;

beforeAll(async () => {
	member = (await f.joinAs("member@kiosks.com", "member")).bearer;
});

async function createKiosk(body: Record<string, unknown> = {}) {
	const res = await f.send("POST", "/v1/kiosks", owner, {
		storeId: f.store.id,
		name: "Totem Entrada",
		...body,
	});
	expect(res.status).toBe(201);
	return f.json<KioskItem>(res);
}

async function activate(id: string) {
	const res = await f.send("POST", `/v1/kiosks/${id}/activate`, owner, {
		plan: "monthly",
		paymentMethod: "pix",
	});
	return { res, body: (await res.json()) as Body<KioskItem> & Problem };
}

describe("POST /v1/kiosks", () => {
	it("401 without credentials, 403 for a member", async () => {
		const body = { storeId: f.store.id, name: "X" };
		const anonymous = await f.send("POST", "/v1/kiosks", {}, body);
		expect(anonymous.status).toBe(401);
		await anonymous.json();
		const res = await f.send("POST", "/v1/kiosks", member, body);
		expect(res.status).toBe(403);
		await res.json();
	});

	it("201 waiting for activation, without code, with defaults", async () => {
		const kiosk = await createKiosk({ paperWidth: 58 });
		expect(kiosk).toMatchObject({
			status: "pending_activation",
			code: null,
			storeId: f.store.id,
			paperWidth: 58,
			licensePlan: null,
		});
	});

	it("400 with errors[] for invalid fields and an inactive store", async () => {
		const res = await f.send("POST", "/v1/kiosks", owner, {
			name: "",
			paperWidth: 60,
		});
		expect(res.status).toBe(400);
		expect(((await res.json()) as Problem).errors?.length).toBeGreaterThan(0);

		const inactive = f.stores.add(f.owner.organizationId, {
			status: "inactive",
		});
		const store = await f.send("POST", "/v1/kiosks", owner, {
			storeId: inactive.id,
			name: "Totem",
		});
		expect(store.status).toBe(400);
		expect(((await store.json()) as Problem).errors?.[0]).toMatchObject({
			path: "storeId",
			message: "Selecione uma loja ativa.",
		});
	});
});

describe("GET /v1/kiosks", () => {
	beforeAll(async () => {
		await createKiosk({ name: "Caixa" });
		const active = await createKiosk({ name: "Açougue" });
		await activate(active.id);
	});

	const get = async (
		query: string,
		headers: Record<string, string> = owner,
	) => {
		const res = await f.call(`/v1/kiosks${query}`, { headers });
		return { res, body: (await res.json()) as Page };
	};

	it("lists for a member with the page envelope", async () => {
		const { res, body } = await get("?sort=name:asc", member);
		expect(res.status).toBe(200);
		expect(body.data.map((k) => k.name)).toEqual([
			"Açougue",
			"Caixa",
			"Totem Entrada",
		]);
		expect(body.meta.page).toEqual({
			limit: 20,
			nextCursor: null,
			hasMore: false,
		});
	});

	it("filters by status and store, sorts and paginates", async () => {
		expect((await get("?status=active")).body.data.map((k) => k.name)).toEqual([
			"Açougue",
		]);
		expect((await get(`?storeId=${randomUUIDv7()}`)).body.data).toEqual([]);
		expect((await get("?search=cai")).body.data.map((k) => k.name)).toEqual([
			"Caixa",
		]);
		const first = await get("?limit=2&sort=name:desc");
		expect(first.body.data.map((k) => k.name)).toEqual([
			"Totem Entrada",
			"Caixa",
		]);
		expect(first.body.meta.page.hasMore).toBe(true);
		const second = await get(
			`?limit=2&sort=name:desc&cursor=${first.body.meta.page.nextCursor}`,
		);
		expect(second.body.data.map((k) => k.name)).toEqual(["Açougue"]);
	});

	it("400 for a bad sort, cursor or status", async () => {
		expect((await get("?sort=code:asc")).res.status).toBe(400);
		expect((await get("?cursor=zzz")).res.status).toBe(400);
		expect((await get("?status=broken")).res.status).toBe(400);
	});

	it("summary for the cards", async () => {
		const res = await f.call("/v1/kiosks/summary", { headers: member });
		expect(await f.json<unknown>(res)).toEqual({
			total: 3,
			active: 1,
			pendingActivation: 2,
			inactive: 0,
		});
	});
});

describe("kiosk by id", () => {
	it("GET, PATCH (owner only) and 404 for another organization", async () => {
		const kiosk = await createKiosk({ name: "Patch" });
		const read = await f.call(`/v1/kiosks/${kiosk.id}`, { headers: member });
		expect(read.status).toBe(200);
		await read.json();
		const forbidden = await f.send("PATCH", `/v1/kiosks/${kiosk.id}`, member, {
			name: "X",
		});
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const patched = await f.send("PATCH", `/v1/kiosks/${kiosk.id}`, owner, {
			name: "Totem Caixa",
			orientation: "horizontal",
		});
		expect(await f.json<unknown>(patched)).toMatchObject({
			name: "Totem Caixa",
			orientation: "horizontal",
		});

		const other = await f.signUpWithOrg("other@kiosks.com", "other-kiosks");
		const hidden = await f.call(`/v1/kiosks/${kiosk.id}`, {
			headers: other.bearer,
		});
		expect(hidden.status).toBe(404);
		expect(((await hidden.json()) as Problem).title).toBe(
			"Totem não encontrado.",
		);
		const bad = await f.call("/v1/kiosks/not-a-uuid", { headers: owner });
		expect(bad.status).toBe(400);
		await bad.json();
	});
});

describe("activation, status and delete", () => {
	it("activates with a 10-hex code, then 409 on a second activation", async () => {
		const kiosk = await createKiosk({ name: "Ativar" });
		const { res, body } = await activate(kiosk.id);
		expect(res.status).toBe(200);
		expect(body.data).toMatchObject({
			status: "active",
			licensePlan: "monthly",
		});
		expect(body.data.code).toMatch(/^[0-9A-F]{10}$/);
		const again = await activate(kiosk.id);
		expect(again.res.status).toBe(409);
		expect(again.body.code).toBe("invalid_transition");
	});

	it("400 for an invalid plan; 403 for a member", async () => {
		const kiosk = await createKiosk({ name: "Plano" });
		const bad = await f.send("POST", `/v1/kiosks/${kiosk.id}/activate`, owner, {
			plan: "weekly",
			paymentMethod: "pix",
		});
		expect(bad.status).toBe(400);
		await bad.json();
		const forbidden = await f.send(
			"POST",
			`/v1/kiosks/${kiosk.id}/activate`,
			member,
			{
				plan: "monthly",
				paymentMethod: "pix",
			},
		);
		expect(forbidden.status).toBe(403);
		await forbidden.json();
	});

	it("inactivates and reactivates; 409 for a pending kiosk", async () => {
		const kiosk = await createKiosk({ name: "Status" });
		const pending = await f.send(
			"POST",
			`/v1/kiosks/${kiosk.id}/status`,
			owner,
			{
				status: "active",
			},
		);
		expect(pending.status).toBe(409);
		expect(((await pending.json()) as Problem).title).toBe(
			"O Totem ainda aguarda ativação.",
		);
		await activate(kiosk.id);
		const inactive = await f.send(
			"POST",
			`/v1/kiosks/${kiosk.id}/status`,
			owner,
			{
				status: "inactive",
			},
		);
		expect((await f.json<KioskItem>(inactive)).status).toBe("inactive");
	});

	it("deletes a pending kiosk (204); 409 with a fix once activated", async () => {
		const pending = await createKiosk({ name: "Excluir" });
		const deleted = await f.send("DELETE", `/v1/kiosks/${pending.id}`, owner);
		expect(deleted.status).toBe(204);
		await deleted.text();
		const gone = await f.call(`/v1/kiosks/${pending.id}`, { headers: owner });
		expect(gone.status).toBe(404);
		await gone.json();

		const active = await createKiosk({ name: "Ativo" });
		await activate(active.id);
		const refused = await f.send("DELETE", `/v1/kiosks/${active.id}`, owner);
		expect(refused.status).toBe(409);
		expect(((await refused.json()) as Problem).fix).toBe(
			"Inative o Totem: ele mantém o histórico de impressões.",
		);
		const member403 = await f.send("DELETE", `/v1/kiosks/${active.id}`, member);
		expect(member403.status).toBe(403);
		await member403.json();
	});
});
