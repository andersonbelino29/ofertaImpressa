import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Problem } from "@offer-hub/http";
import { randomUUIDv7 } from "bun";
import { createKiosksFixture } from "../testing/kiosks-fixture";

const f = await createKiosksFixture("layouts-routes");
afterAll(() => f.db.close());

const owner = f.owner.bearer;
let member: Record<string, string>;
let kioskId: string;

type View = {
	storeId: string;
	kioskId: string | null;
	layout: Record<string, unknown> & { source: string; title: string };
	updatedAt: string | null;
};

const layout = (overrides: Record<string, unknown> = {}) => ({
	storeId: f.store.id,
	style: "minimal",
	title: "OFERTAS DA SEMANA",
	message: "Toque e imprima.",
	buttonLabel: "IMPRIMIR",
	primaryColor: "#123456",
	secondaryColor: "#FFD400",
	...overrides,
});

beforeAll(async () => {
	member = (await f.joinAs("member@layouts.com", "member")).bearer;
	const res = await f.send("POST", "/v1/kiosks", owner, {
		storeId: f.store.id,
		name: "Totem",
	});
	kioskId = (await f.json<{ id: string }>(res)).id;
});

const get = async (query: string, headers: Record<string, string> = owner) => {
	const res = await f.call(`/v1/kiosk-layouts${query}`, { headers });
	return { res, body: (await res.json()) as { data: View } & Problem };
};

describe("GET /v1/kiosk-layouts", () => {
	it("401 without credentials; defaults with the store branding for a member", async () => {
		expect((await get(`?storeId=${f.store.id}`, {})).res.status).toBe(401);
		const { res, body } = await get(`?storeId=${f.store.id}`, member);
		expect(res.status).toBe(200);
		expect(body.data).toEqual({
			storeId: f.store.id,
			kioskId: null,
			layout: {
				style: "classic",
				title: "OFERTAS DO DIA",
				message: "Confira as ofertas que preparamos para você.",
				buttonLabel: "IMPRIMIR OFERTAS",
				primaryColor: "#078738",
				secondaryColor: "#0bb34b",
				logoUrl: null,
				source: "default",
			},
			updatedAt: null,
		});
	});

	it("400 without store, 404 for an unknown store or kiosk", async () => {
		expect((await get("")).res.status).toBe(400);
		expect((await get(`?storeId=${randomUUIDv7()}`)).res.status).toBe(404);
		expect(
			(await get(`?storeId=${f.store.id}&kioskId=${randomUUIDv7()}`)).res
				.status,
		).toBe(404);
	});
});

describe("PUT /v1/kiosk-layouts", () => {
	it("403 for a member; 400 with the Portuguese message for an empty title", async () => {
		const forbidden = await f.send(
			"PUT",
			"/v1/kiosk-layouts",
			member,
			layout(),
		);
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const bad = await f.send(
			"PUT",
			"/v1/kiosk-layouts",
			owner,
			layout({ title: "" }),
		);
		expect(bad.status).toBe(400);
		expect(((await bad.json()) as Problem).errors?.[0]).toMatchObject({
			path: "title",
			message: "Preencha o título e o botão.",
		});
	});

	it("saves the store default, then a kiosk layout; GET says the source", async () => {
		const saved = await f.send("PUT", "/v1/kiosk-layouts", owner, layout());
		expect(saved.status).toBe(200);
		expect(await f.json<unknown>(saved)).toMatchObject({
			kioskId: null,
			style: "minimal",
			secondaryColor: "#ffd400",
			logoUrl: null,
		});
		const store = await get(`?storeId=${f.store.id}&kioskId=${kioskId}`);
		expect(store.body.data.layout).toMatchObject({
			title: "OFERTAS DA SEMANA",
			source: "store",
		});

		const own = await f.send(
			"PUT",
			"/v1/kiosk-layouts",
			owner,
			layout({ kioskId, title: "TOTEM 1", logoUrl: "https://cdn/l.png" }),
		);
		await own.json();
		const kiosk = await get(`?storeId=${f.store.id}&kioskId=${kioskId}`);
		expect(kiosk.body.data).toMatchObject({
			kioskId,
			layout: {
				title: "TOTEM 1",
				logoUrl: "https://cdn/l.png",
				source: "kiosk",
			},
		});
		expect(kiosk.body.data.updatedAt).not.toBeNull();
	});

	it("400 for a kiosk of another store", async () => {
		const other = f.stores.add(f.owner.organizationId);
		const res = await f.send(
			"PUT",
			"/v1/kiosk-layouts",
			owner,
			layout({ storeId: other.id, kioskId }),
		);
		expect(res.status).toBe(400);
		expect(((await res.json()) as Problem).errors?.[0]?.message).toBe(
			"Totem não pertence à loja.",
		);
	});
});
