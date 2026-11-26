import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { CrmEvents } from "@offer-hub/crm";
import { createCrmInfra } from "@offer-hub/crm/infra";
import { createCrmModule } from "@offer-hub/crm/module";
import { FakeStoreLookup } from "@offer-hub/crm/testing";
import type { Problem } from "@offer-hub/http";
import { RecordingEventPublisher } from "@offer-hub/kernel/testing";
import { createAreaFixture } from "../../../testing/area-fixture";
import { crmModule } from "../crm.module";

type Body<T> = { data: T; meta: Record<string, unknown> };
type ListItem = {
	id: string;
	name: string;
	description: string | null;
	memberCount: number;
};
type Page<T> = Body<T[]> & {
	meta: { page: { nextCursor: string | null; hasMore: boolean } };
};

const stores = new FakeStoreLookup();
const f = await createAreaFixture(
	({ auth, db }) =>
		crmModule({
			auth,
			crm: createCrmModule({
				...createCrmInfra({ db }),
				events: new RecordingEventPublisher<CrmEvents>(),
				stores,
			}),
		}),
	"listas",
);
afterAll(() => f.close());

const STORE = crypto.randomUUID();
stores.add(f.owner.organizationId, {
	id: STORE,
	name: "Mercado",
	status: "active",
});
const owner = f.owner.bearer;
let member: Record<string, string>;
let seq = 0;

async function contact(name: string) {
	const res = await f.send("POST", "/v1/contacts", owner, {
		storeId: STORE,
		name,
		whatsapp: `4899914${String(++seq).padStart(4, "0")}`,
	});
	return ((await res.json()) as Body<{ id: string }>).data.id;
}

async function createList(body: Record<string, unknown>) {
	const res = await f.send("POST", "/v1/contact-lists", owner, body);
	expect(res.status).toBe(201);
	return ((await res.json()) as Body<ListItem>).data;
}

const get = async <T>(
	path: string,
	headers: Record<string, string> = owner,
) => {
	const res = await f.call(path, { headers });
	return { res, body: (await res.json()) as Page<T> & Problem };
};

let ana: string;
let bia: string;
let caio: string;
beforeAll(async () => {
	member = (await f.joinAs("operador@listas.com", "member")).bearer;
	ana = await contact("Ana Paula");
	bia = await contact("Bia Lopes");
	caio = await contact("Caio Reis");
});

describe("POST /v1/contact-lists", () => {
	it("401 without credentials", async () => {
		const res = await f.send("POST", "/v1/contact-lists", {}, { name: "x" });
		expect(res.status).toBe(401);
		await res.text();
	});

	it("201 with first members; 409 on name for the same name in another case", async () => {
		const list = await createList({
			name: "Churrasco",
			description: "Clientes do açougue",
			contactIds: [ana, bia],
		});
		expect(list).toMatchObject({ name: "Churrasco", memberCount: 2 });
		const dup = await f.send("POST", "/v1/contact-lists", member, {
			name: "CHURRASCO",
		});
		expect(dup.status).toBe(409);
		expect(((await dup.json()) as Problem).errors?.[0]).toEqual({
			path: "name",
			message: "Já existe uma lista com este nome.",
			code: "taken",
		});
	});

	it("400 with errors[] for a blank name or an unavailable contact", async () => {
		const blank = await f.send("POST", "/v1/contact-lists", owner, {
			name: " ",
		});
		expect(blank.status).toBe(400);
		expect(((await blank.json()) as Problem).errors?.[0]?.message).toBe(
			"Informe o nome da lista.",
		);
		const unavailable = await f.send("POST", "/v1/contact-lists", owner, {
			name: "Fantasma",
			contactIds: [crypto.randomUUID()],
		});
		expect(((await unavailable.json()) as Problem).errors?.[0]?.path).toBe(
			"contactIds",
		);
	});
});

describe("GET /v1/contact-lists", () => {
	beforeAll(async () => {
		await createList({ name: "Aniversariantes" });
		await createList({ name: "Bebidas" });
	});

	it("lists open lists with member counts, searches, sorts and paginates", async () => {
		const { res, body } = await get<ListItem>("/v1/contact-lists", member);
		expect(res.status).toBe(200);
		expect(body.data.map((l) => [l.name, l.memberCount])).toEqual([
			["Aniversariantes", 0],
			["Bebidas", 0],
			["Churrasco", 2],
		]);
		expect(
			(await get<ListItem>("/v1/contact-lists?search=beb")).body.data.map(
				(l) => l.name,
			),
		).toEqual(["Bebidas"]);
		const first = await get<ListItem>(
			"/v1/contact-lists?limit=2&sort=name:desc",
		);
		const second = await get<ListItem>(
			`/v1/contact-lists?limit=2&sort=name:desc&cursor=${first.body.meta.page.nextCursor}`,
		);
		expect(
			[...first.body.data, ...second.body.data].map((l) => l.name),
		).toEqual(["Churrasco", "Bebidas", "Aniversariantes"]);
		expect(
			(await get("/v1/contact-lists?sort=memberCount:asc")).res.status,
		).toBe(400);
	});

	it("summary counts the open lists", async () => {
		const { body } = await get("/v1/contact-lists/summary", member);
		expect((body as unknown as Body<unknown>).data).toEqual({ total: 3 });
	});
});

describe("list by id and members", () => {
	it("GET 200, 404 for another organization", async () => {
		const list = await createList({ name: "Detalhe" });
		expect((await get(`/v1/contact-lists/${list.id}`, member)).res.status).toBe(
			200,
		);
		const other = await f.signUpWithOrg("boss@outra.com", "outra");
		expect(
			(await get(`/v1/contact-lists/${list.id}`, other.bearer)).res.status,
		).toBe(404);
	});

	it("PATCH renames; 409 on a taken name", async () => {
		const list = await createList({ name: "Renomear" });
		const res = await f.send("PATCH", `/v1/contact-lists/${list.id}`, member, {
			name: "Renomeada",
			description: "Nova descrição",
		});
		expect(((await res.json()) as Body<ListItem>).data).toMatchObject({
			name: "Renomeada",
			description: "Nova descrição",
		});
		const taken = await f.send("PATCH", `/v1/contact-lists/${list.id}`, owner, {
			name: "bebidas",
		});
		expect(taken.status).toBe(409);
		await taken.text();
	});

	it("adds, lists (and excludes from the contacts list) and removes members", async () => {
		const list = await createList({ name: "Membros", contactIds: [ana] });
		const added = await f.send(
			"POST",
			`/v1/contact-lists/${list.id}/members`,
			member,
			{
				contactIds: [ana, bia],
			},
		);
		expect(((await added.json()) as Body<unknown>).data).toEqual({ added: 1 });

		const members = await get<{ id: string; name: string; isNew: boolean }>(
			`/v1/contact-lists/${list.id}/members?sort=name:asc`,
			member,
		);
		expect(members.body.data.map((c) => c.name)).toEqual([
			"Ana Paula",
			"Bia Lopes",
		]);
		expect(members.body.data[0]?.isNew).toBe(true);
		expect(
			(
				await get<{ id: string }>(`/v1/contacts?excludeListId=${list.id}`)
			).body.data.map((c) => c.id),
		).toEqual([caio]);
		expect(
			(
				await get<{ id: string }>(`/v1/contacts?listId=${list.id}&search=bia`)
			).body.data.map((c) => c.id),
		).toEqual([bia]);

		const removed = await f.send(
			"DELETE",
			`/v1/contact-lists/${list.id}/members/${bia}`,
			member,
		);
		expect(removed.status).toBe(204);
		await removed.text();
		expect(
			(await get<ListItem>(`/v1/contact-lists/${list.id}`)).body.data,
		).toMatchObject({
			memberCount: 1,
		});
		const again = await f.send(
			"DELETE",
			`/v1/contact-lists/${list.id}/members/${bia}`,
			member,
		);
		expect(again.status).toBe(404);
		await again.text();
	});

	it("400 on contactIds for an unavailable contact; 404 for members of an unknown list", async () => {
		const list = await createList({ name: "Erros" });
		const bad = await f.send(
			"POST",
			`/v1/contact-lists/${list.id}/members`,
			owner,
			{
				contactIds: [crypto.randomUUID()],
			},
		);
		expect(bad.status).toBe(400);
		await bad.text();
		expect(
			(await get(`/v1/contact-lists/${crypto.randomUUID()}/members`)).res
				.status,
		).toBe(404);
	});

	it("DELETE archives: 403 for a member, 204 for the owner, then 404 and the name is free", async () => {
		const list = await createList({ name: "Arquivar" });
		const forbidden = await f.send(
			"DELETE",
			`/v1/contact-lists/${list.id}`,
			member,
		);
		expect(forbidden.status).toBe(403);
		await forbidden.text();
		const res = await f.send("DELETE", `/v1/contact-lists/${list.id}`, owner);
		expect(res.status).toBe(204);
		await res.text();
		expect((await get(`/v1/contact-lists/${list.id}`)).res.status).toBe(404);
		expect((await createList({ name: "Arquivar" })).id).not.toBe(list.id);
	});
});
