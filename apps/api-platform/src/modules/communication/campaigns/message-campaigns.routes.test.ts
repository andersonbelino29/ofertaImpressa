import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { aiError } from "@offer-hub/ai";
import {
	createTestCommunicationOnDb,
	type TestCommunicationOnDb,
} from "@offer-hub/communication/testing";
import type { Problem } from "@offer-hub/http";
import { createAreaFixture } from "../../../testing/area-fixture";
import { communicationModule } from "../communication.module";

type Body<T> = { data: T };
type Campaign = {
	id: string;
	name: string;
	storeId: string | null;
	listId: string | null;
	status: string;
	aiGenerated: boolean;
	scheduledAt: string | null;
	sentAt: string | null;
	recipientsCount: number;
};
type Page = Body<Campaign[]> & {
	meta: {
		page: { nextCursor: string | null; hasMore: boolean; limit: number };
	};
};

let comm: TestCommunicationOnDb;
const f = await createAreaFixture((t) => {
	comm = createTestCommunicationOnDb(t.db);
	return communicationModule({ auth: t.auth, communication: comm });
});
afterAll(() => f.close());

const owner = f.owner.bearer;
const org = f.owner.organizationId;
let member: Record<string, string>;
let storeId: string;
let otherStoreId: string;

const inAnHour = () =>
	new Date(comm.clock.now().getTime() + 3_600_000).toISOString();

async function create(body: Record<string, unknown> = {}) {
	const res = await f.send("POST", "/v1/message-campaigns", owner, {
		name: "Quinta da Carne",
		storeId,
		body: "Olá [NOME]! *Quinta da Carne* no [LOJA].",
		...body,
	});
	expect(res.status).toBe(201);
	return ((await res.json()) as Body<Campaign>).data;
}

async function json<T>(res: Response) {
	return (await res.json()) as T;
}

beforeAll(async () => {
	member = (await f.joinAs("member@acme.com", "member")).bearer;
	storeId = comm.stores.add(org, "Mercado Centro").id;
	otherStoreId = comm.stores.add(org, "Mercado Bairro").id;
	comm.contacts.add(org, { storeId, name: "Ana" });
	comm.contacts.add(org, { storeId, name: "Bia" });
	comm.contacts.add(org, { storeId, name: "Inativa", active: false });
});

describe("POST /v1/message-campaigns", () => {
	it("401 without credentials, 403 for a member", async () => {
		const body = { name: "x", body: "y" };
		const anonymous = await f.send("POST", "/v1/message-campaigns", {}, body);
		expect(anonymous.status).toBe(401);
		await anonymous.json();
		const res = await f.send("POST", "/v1/message-campaigns", member, body);
		expect(res.status).toBe(403);
		await res.json();
	});

	it("201 creates a draft", async () => {
		const campaign = await create({ aiGenerated: true });
		expect(campaign).toMatchObject({
			name: "Quinta da Carne",
			storeId,
			listId: null,
			status: "draft",
			aiGenerated: true,
			scheduledAt: null,
			sentAt: null,
			recipientsCount: 0,
		});
	});

	it("400 with errors[] for an empty name or another organization's store", async () => {
		const empty = await f.send("POST", "/v1/message-campaigns", owner, {
			name: "",
			body: "Oi",
		});
		expect(empty.status).toBe(400);
		expect((await json<Problem>(empty)).errors?.[0]?.path).toBe("name");
		const store = await f.send("POST", "/v1/message-campaigns", owner, {
			name: "x",
			body: "Oi",
			storeId: crypto.randomUUID(),
		});
		expect(store.status).toBe(400);
		expect((await json<Problem>(store)).errors?.[0]).toMatchObject({
			path: "storeId",
			message: "Loja não encontrada.",
		});
	});
});

describe("GET /v1/message-campaigns", () => {
	const get = async (
		query: string,
		headers: Record<string, string> = owner,
	) => {
		const res = await f.call(`/v1/message-campaigns${query}`, { headers });
		return { res, body: await json<Page>(res) };
	};

	beforeAll(async () => {
		await create({ name: "Sexta do Peixe", storeId: otherStoreId });
		await Bun.sleep(2);
		await create({ name: "Sábado da Feira", storeId: null });
	});

	it("lists newest first for a member, with the page envelope", async () => {
		const { res, body } = await get("?search=a", member);
		expect(res.status).toBe(200);
		expect(body.data.map((c) => c.name).slice(0, 2)).toEqual([
			"Sábado da Feira",
			"Sexta do Peixe",
		]);
		expect(body.meta.page).toMatchObject({ limit: 20, hasMore: false });
	});

	it("filters by status, store and name; sorts and paginates", async () => {
		expect(
			(await get(`?storeId=${otherStoreId}`)).body.data.map((c) => c.name),
		).toEqual(["Sexta do Peixe"]);
		expect((await get("?status=sent")).body.data).toEqual([]);
		expect((await get("?search=peixe")).body.data).toHaveLength(1);
		const first = await get("?limit=2&sort=name:asc");
		expect(first.body.meta.page.hasMore).toBe(true);
		const second = await get(
			`?limit=2&sort=name:asc&cursor=${first.body.meta.page.nextCursor}`,
		);
		const names = [...first.body.data, ...second.body.data].map((c) => c.name);
		expect(new Set(names).size).toBe(names.length);
	});

	it("400 for a bad sort, status or cursor", async () => {
		expect((await get("?sort=body:asc")).res.status).toBe(400);
		expect((await get("?status=lost")).res.status).toBe(400);
		expect((await get("?cursor=zzz")).res.status).toBe(400);
	});

	it("401 without credentials", async () => {
		expect((await get("", {})).res.status).toBe(401);
	});
});

describe("campaign lifecycle", () => {
	it("GET by id, 404 for another organization, 400 for a bad id", async () => {
		const campaign = await create();
		const res = await f.call(`/v1/message-campaigns/${campaign.id}`, {
			headers: member,
		});
		expect(res.status).toBe(200);
		expect((await json<Body<Campaign>>(res)).data.id).toBe(campaign.id);
		const other = await f.signUpWithOrg("owner@other.com", "other");
		const foreign = await f.call(`/v1/message-campaigns/${campaign.id}`, {
			headers: other.bearer,
		});
		expect(foreign.status).toBe(404);
		await foreign.json();
		const bad = await f.call("/v1/message-campaigns/nope", { headers: owner });
		expect(bad.status).toBe(400);
		await bad.json();
	});

	it("PATCH, schedule, cancel and delete", async () => {
		const campaign = await create();
		const patched = await f.send(
			"PATCH",
			`/v1/message-campaigns/${campaign.id}`,
			owner,
			{
				name: "Quinta Especial",
				storeId: null,
			},
		);
		expect(patched.status).toBe(200);
		expect((await json<Body<Campaign>>(patched)).data).toMatchObject({
			name: "Quinta Especial",
			storeId: null,
		});

		const past = await f.send(
			"POST",
			`/v1/message-campaigns/${campaign.id}/schedule`,
			owner,
			{
				scheduledAt: "2020-01-01T00:00:00.000Z",
			},
		);
		expect(past.status).toBe(400);
		expect((await json<Problem>(past)).errors?.[0]).toMatchObject({
			path: "scheduledAt",
			code: "past",
		});
		const missing = await f.send(
			"POST",
			`/v1/message-campaigns/${campaign.id}/schedule`,
			owner,
			{},
		);
		expect(missing.status).toBe(400);
		await missing.json();

		const at = inAnHour();
		const scheduled = await f.send(
			"POST",
			`/v1/message-campaigns/${campaign.id}/schedule`,
			owner,
			{ scheduledAt: at },
		);
		expect(scheduled.status).toBe(200);
		expect((await json<Body<Campaign>>(scheduled)).data).toMatchObject({
			status: "scheduled",
			scheduledAt: at,
		});

		const busy = await f.send(
			"DELETE",
			`/v1/message-campaigns/${campaign.id}`,
			owner,
		);
		expect(busy.status).toBe(409);
		await busy.json();

		const canceled = await f.send(
			"POST",
			`/v1/message-campaigns/${campaign.id}/cancel`,
			owner,
		);
		expect(canceled.status).toBe(200);
		expect((await json<Body<Campaign>>(canceled)).data.status).toBe("canceled");
		const again = await f.send(
			"POST",
			`/v1/message-campaigns/${campaign.id}/cancel`,
			owner,
		);
		expect(again.status).toBe(409);
		expect((await json<Problem>(again)).code).toBe("invalid_transition");

		const forbidden = await f.send(
			"DELETE",
			`/v1/message-campaigns/${campaign.id}`,
			member,
		);
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const deleted = await f.send(
			"DELETE",
			`/v1/message-campaigns/${campaign.id}`,
			owner,
		);
		expect(deleted.status).toBe(204);
		const gone = await f.send(
			"DELETE",
			`/v1/message-campaigns/${campaign.id}`,
			owner,
		);
		expect(gone.status).toBe(404);
		await gone.json();
	});

	it("sends now to the audience; a second send and edits are 409", async () => {
		const campaign = await create();
		const forbidden = await f.send(
			"POST",
			`/v1/message-campaigns/${campaign.id}/send`,
			member,
		);
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const res = await f.send(
			"POST",
			`/v1/message-campaigns/${campaign.id}/send`,
			owner,
		);
		expect(res.status).toBe(200);
		const sent = (await json<Body<Campaign>>(res)).data;
		expect(sent).toMatchObject({ status: "sent", recipientsCount: 2 });
		expect(sent.sentAt).not.toBeNull();

		const again = await f.send(
			"POST",
			`/v1/message-campaigns/${campaign.id}/send`,
			owner,
		);
		expect(again.status).toBe(409);
		expect((await json<Problem>(again)).code).toBe("invalid_transition");
		const edit = await f.send(
			"PATCH",
			`/v1/message-campaigns/${campaign.id}`,
			owner,
			{
				name: "x",
			},
		);
		expect(edit.status).toBe(409);
		await edit.json();

		const summary = await f.call("/v1/message-campaigns/summary", {
			headers: member,
		});
		expect(
			(await json<Body<{ sent: number; messagesSent: number }>>(summary)).data,
		).toMatchObject({ sent: 1, messagesSent: 2 });
	});

	it("409 empty_audience when nobody would receive it", async () => {
		const campaign = await create({ storeId: otherStoreId });
		const res = await f.send(
			"POST",
			`/v1/message-campaigns/${campaign.id}/send`,
			owner,
		);
		expect(res.status).toBe(409);
		expect(await json<Problem>(res)).toMatchObject({
			code: "empty_audience",
			title: "Nenhum contato ativo com consentimento foi encontrado.",
		});
	});
});

describe("POST /v1/message-campaigns/copy", () => {
	it("writes copy with AI", async () => {
		comm.model.reply("*Quinta da Carne* 🥩 Venha ao Mercado!");
		const res = await f.send("POST", "/v1/message-campaigns/copy", owner, {
			context: "Quinta da carne com picanha",
		});
		expect(res.status).toBe(200);
		expect((await json<Body<{ body: string }>>(res)).data).toEqual({
			body: "*Quinta da Carne* 🥩 Venha ao Mercado!",
		});
	});

	it("400 for a context over 6000 chars, 403 for a member", async () => {
		const long = await f.send("POST", "/v1/message-campaigns/copy", owner, {
			context: "x".repeat(6001),
		});
		expect(long.status).toBe(400);
		expect((await json<Problem>(long)).errors?.[0]?.path).toBe("context");
		const res = await f.send("POST", "/v1/message-campaigns/copy", member, {
			context: "x",
		});
		expect(res.status).toBe(403);
		await res.json();
	});

	it("passes the model's Portuguese error through", async () => {
		comm.model.reply(aiError("ai_rate_limited"));
		const res = await f.send("POST", "/v1/message-campaigns/copy", owner, {
			context: "x",
		});
		expect(res.status).toBe(429);
		expect(await json<Problem>(res)).toMatchObject({
			code: "ai_rate_limited",
			title: "A IA atingiu o limite de uso. Aguarde e tente novamente.",
		});
	});
});
