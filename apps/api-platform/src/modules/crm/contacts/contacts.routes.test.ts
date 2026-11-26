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
type ContactItem = {
	id: string;
	storeId: string;
	name: string;
	whatsapp: string;
	status: string;
	source: string;
	tags: string[];
	isNew: boolean;
	consent: boolean;
};
type Page = Body<ContactItem[]> & {
	meta: { page: { nextCursor: string | null; hasMore: boolean } };
};

const stores = new FakeStoreLookup();
const events = new RecordingEventPublisher<CrmEvents>();
const f = await createAreaFixture(({ auth, db }) =>
	crmModule({
		auth,
		crm: createCrmModule({ ...createCrmInfra({ db }), events, stores }),
	}),
);
afterAll(() => f.close());

const STORE = crypto.randomUUID();
const STORE_2 = crypto.randomUUID();
const CLOSED = crypto.randomUUID();
stores.add(f.owner.organizationId, {
	id: STORE,
	name: "Mercado Centro",
	status: "active",
});
stores.add(f.owner.organizationId, {
	id: STORE_2,
	name: "Mercado Bairro",
	status: "active",
});
stores.add(f.owner.organizationId, {
	id: CLOSED,
	name: "Fechado",
	status: "inactive",
});

const owner = f.owner.bearer;
let member: Record<string, string>;
let seq = 0;
const nextWhatsapp = () => `4899913${String(++seq).padStart(4, "0")}`;

async function createContact(body: Record<string, unknown> = {}) {
	const res = await f.send("POST", "/v1/contacts", owner, {
		storeId: STORE,
		name: "João Silva",
		whatsapp: nextWhatsapp(),
		consent: true,
		...body,
	});
	expect(res.status).toBe(201);
	return ((await res.json()) as Body<ContactItem>).data;
}

const get = async (path: string, headers: Record<string, string> = owner) => {
	const res = await f.call(path, { headers });
	return { res, body: (await res.json()) as Page & Problem };
};

beforeAll(async () => {
	member = (await f.joinAs("operador@acme.com", "member")).bearer;
});

describe("POST /v1/contacts", () => {
	it("401 without credentials", async () => {
		const res = await f.send(
			"POST",
			"/v1/contacts",
			{},
			{
				storeId: STORE,
				name: "Sem Login",
				whatsapp: nextWhatsapp(),
			},
		);
		expect(res.status).toBe(401);
		await res.text();
	});

	it("201 for a member (operador), masked number normalized, source manual", async () => {
		const res = await f.send("POST", "/v1/contacts", member, {
			storeId: STORE,
			name: "Maria Operadora",
			whatsapp: "(48) 99999-0001",
			tags: ["vip", "VIP"],
		});
		expect(res.status).toBe(201);
		const contact = ((await res.json()) as Body<ContactItem>).data;
		expect(contact).toMatchObject({
			whatsapp: "48999990001",
			source: "manual",
			status: "active",
			tags: ["vip"],
			isNew: true,
			consent: false,
		});
		expect(events.events.at(-1)?.type).toBe("contact.registered");
	});

	it("409 on whatsapp for a number already in the store", async () => {
		await createContact({ whatsapp: "48999990002" });
		const res = await f.send("POST", "/v1/contacts", owner, {
			storeId: STORE,
			name: "Outro Nome",
			whatsapp: "48 99999-0002",
		});
		expect(res.status).toBe(409);
		expect(((await res.json()) as Problem).errors?.[0]).toEqual({
			path: "whatsapp",
			message: "Este WhatsApp já está cadastrado nesta loja.",
			code: "taken",
		});
	});

	it("400 with errors[] for invalid fields and for an inactive store", async () => {
		const bad = await f.send("POST", "/v1/contacts", owner, {
			storeId: STORE,
			name: "Jo",
			whatsapp: "123",
		});
		expect(bad.status).toBe(400);
		expect(((await bad.json()) as Problem).errors?.map((e) => e.path)).toEqual([
			"name",
			"whatsapp",
		]);
		const closed = await f.send("POST", "/v1/contacts", owner, {
			storeId: CLOSED,
			name: "Ana Paula",
			whatsapp: nextWhatsapp(),
		});
		expect(closed.status).toBe(400);
		expect(((await closed.json()) as Problem).errors?.[0]).toMatchObject({
			path: "storeId",
			message: "Selecione uma loja ativa.",
		});
	});
});

describe("GET /v1/contacts", () => {
	let other: { bearer: Record<string, string> };
	beforeAll(async () => {
		other = await f.signUpWithOrg("boss@other.com", "other");
		await createContact({
			name: "Zeca Filtro",
			storeId: STORE_2,
			tags: ["Açougue"],
		});
		await createContact({ name: "Yara Filtro", status: "inactive" });
	});

	it("lists with the page envelope, filtered by store, search and tab", async () => {
		const { res, body } = await get(
			"/v1/contacts?search=filtro&sort=name:asc",
			member,
		);
		expect(res.status).toBe(200);
		expect(body.data.map((c) => c.name)).toEqual([
			"Yara Filtro",
			"Zeca Filtro",
		]);
		expect(body.meta.page).toMatchObject({ hasMore: false, nextCursor: null });
		expect(
			(await get(`/v1/contacts?storeId=${STORE_2}`)).body.data.map(
				(c) => c.name,
			),
		).toEqual(["Zeca Filtro"]);
		expect(
			(await get("/v1/contacts?search=açoug")).body.data.map((c) => c.name),
		).toEqual(["Zeca Filtro"]);
		const inactive = (await get("/v1/contacts?tab=inactive")).body.data.map(
			(c) => c.name,
		);
		expect(inactive).toEqual(["Yara Filtro"]);
		expect((await get("/v1/contacts?tab=active")).body.data).toEqual([]);
		expect((await get("/v1/contacts", other.bearer)).body.data).toEqual([]);
	});

	it("sorts and paginates with the cursor", async () => {
		const first = await get("/v1/contacts?limit=2&sort=name:desc");
		expect(first.body.meta.page.hasMore).toBe(true);
		const second = await get(
			`/v1/contacts?limit=2&sort=name:desc&cursor=${first.body.meta.page.nextCursor}`,
		);
		const ids = [...first.body.data, ...second.body.data].map((c) => c.id);
		expect(new Set(ids).size).toBe(4);
	});

	it("400 for a bad sort, tab or cursor", async () => {
		for (const query of [
			"?sort=whatsapp:asc",
			"?tab=old",
			"?cursor=zzz",
			"?storeId=x",
		]) {
			const { res, body } = await get(`/v1/contacts${query}`);
			expect(res.status).toBe(400);
			expect(body.errors?.length).toBeGreaterThan(0);
		}
	});

	it("summary for the cards and tabs, per store", async () => {
		const { res, body } = await get(
			`/v1/contacts/summary?storeId=${STORE_2}`,
			member,
		);
		expect(res.status).toBe(200);
		expect((body as unknown as Body<unknown>).data).toEqual({
			total: 1,
			new72h: 1,
			active: 1,
			consent: 1,
			inactive: 0,
			tabs: { all: 1, new: 1, active: 0, inactive: 0 },
		});
	});

	it("exports the filtered contacts as CSV with masked numbers", async () => {
		const res = await f.call(
			"/v1/contacts/export.csv?search=filtro&sort=name:asc",
			{
				headers: member,
			},
		);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toContain("text/csv");
		const text = await res.text();
		const lines = text.replace(/^﻿/, "").trim().split("\r\n");
		expect(lines[0]).toBe(
			"nome;whatsapp;loja;origem;status;consentimento;tags;observacoes;cadastrado_em;ultima_mensagem_em",
		);
		expect(lines[1]).toStartWith("Yara Filtro;(48) 99913-");
		expect(lines[1]).toContain(";Mercado Centro;Manual;Inativo;Sim;;;");
		expect(lines[2]).toContain(";Mercado Bairro;Manual;Ativo;Sim;Açougue;");
	});
});

describe("contact by id", () => {
	it("GET 200, 404 for another organization, 400 for a bad id", async () => {
		const contact = await createContact();
		expect((await get(`/v1/contacts/${contact.id}`, member)).res.status).toBe(
			200,
		);
		const other = await f.signUpWithOrg("boss2@other.com", "other2");
		expect(
			(await get(`/v1/contacts/${contact.id}`, other.bearer)).res.status,
		).toBe(404);
		expect((await get("/v1/contacts/abc")).res.status).toBe(400);
	});

	it("PATCH updates; 409 on whatsapp when taken in the store", async () => {
		const a = await createContact();
		const b = await createContact();
		const patched = await f.send("PATCH", `/v1/contacts/${b.id}`, member, {
			name: "Novo Nome",
			tags: ["padaria"],
			notes: "Prefere pão",
		});
		expect(patched.status).toBe(200);
		expect(((await patched.json()) as Body<ContactItem>).data).toMatchObject({
			name: "Novo Nome",
			tags: ["padaria"],
		});
		const taken = await f.send("PATCH", `/v1/contacts/${b.id}`, owner, {
			whatsapp: a.whatsapp,
		});
		expect(taken.status).toBe(409);
		expect(((await taken.json()) as Problem).errors?.[0]?.path).toBe(
			"whatsapp",
		);
	});

	it("status change 200, then 409 invalid_transition for the same status", async () => {
		const contact = await createContact();
		const res = await f.send(
			"POST",
			`/v1/contacts/${contact.id}/status`,
			member,
			{
				status: "inactive",
			},
		);
		expect(((await res.json()) as Body<ContactItem>).data.status).toBe(
			"inactive",
		);
		const again = await f.send(
			"POST",
			`/v1/contacts/${contact.id}/status`,
			member,
			{
				status: "inactive",
			},
		);
		expect(again.status).toBe(409);
		expect(((await again.json()) as Problem).code).toBe("invalid_transition");
	});

	it("DELETE: 403 for a member, 204 for the owner, then hidden (404)", async () => {
		const contact = await createContact();
		const forbidden = await f.send(
			"DELETE",
			`/v1/contacts/${contact.id}`,
			member,
		);
		expect(forbidden.status).toBe(403);
		await forbidden.text();
		const res = await f.send("DELETE", `/v1/contacts/${contact.id}`, owner);
		expect(res.status).toBe(204);
		await res.text();
		expect((await get(`/v1/contacts/${contact.id}`)).res.status).toBe(404);
		const again = await f.send("DELETE", `/v1/contacts/${contact.id}`, owner);
		expect(again.status).toBe(404);
		await again.text();
	});

	it("lists the lists of a contact", async () => {
		const contact = await createContact();
		const created = await f.send("POST", "/v1/contact-lists", owner, {
			name: "Lista do contato",
			contactIds: [contact.id],
		});
		const listId = ((await created.json()) as Body<{ id: string }>).data.id;
		const { body } = await get(`/v1/contacts/${contact.id}/lists`, member);
		expect((body as unknown as Body<unknown>).data).toEqual([
			{ id: listId, name: "Lista do contato" },
		]);
	});
});

describe("POST /v1/contacts/bulk", () => {
	it("inactivates the selection", async () => {
		const a = await createContact();
		const b = await createContact();
		const res = await f.send("POST", "/v1/contacts/bulk", member, {
			action: "inactivate",
			contactIds: [a.id, b.id],
		});
		expect(res.status).toBe(200);
		expect(((await res.json()) as Body<unknown>).data).toEqual({
			action: "inactivate",
			affected: 2,
			listId: null,
		});
	});

	it("delete needs contact:delete (403 for a member), 200 for the owner", async () => {
		const a = await createContact();
		const forbidden = await f.send("POST", "/v1/contacts/bulk", member, {
			action: "delete",
			contactIds: [a.id],
		});
		expect(forbidden.status).toBe(403);
		await forbidden.text();
		const res = await f.send("POST", "/v1/contacts/bulk", owner, {
			action: "delete",
			contactIds: [a.id],
		});
		expect(
			((await res.json()) as Body<{ affected: number }>).data.affected,
		).toBe(1);
	});

	it("adds to a new list; 400 on contactIds for an unavailable contact", async () => {
		const a = await createContact();
		const res = await f.send("POST", "/v1/contacts/bulk", member, {
			action: "add_to_list",
			contactIds: [a.id],
			newListName: "Lista em massa",
		});
		const data = (
			(await res.json()) as Body<{ listId: string; affected: number }>
		).data;
		expect(data.affected).toBe(1);
		expect((await get(`/v1/contact-lists/${data.listId}`)).res.status).toBe(
			200,
		);

		const bad = await f.send("POST", "/v1/contacts/bulk", member, {
			action: "inactivate",
			contactIds: [crypto.randomUUID()],
		});
		expect(bad.status).toBe(400);
		expect(((await bad.json()) as Problem).errors?.[0]).toMatchObject({
			path: "contactIds",
			message: "Há contatos indisponíveis ou de outra empresa na seleção.",
		});
	});
});

describe("POST /v1/contacts/imports", () => {
	const upload = (form: FormData, headers: Record<string, string> = member) =>
		f.call("/v1/contacts/imports", { method: "POST", headers, body: form });

	const csvForm = (csv: string, storeId = STORE, name = "contatos.csv") => {
		const form = new FormData();
		form.set("file", new File([csv], name, { type: "text/csv" }));
		form.set("storeId", storeId);
		return form;
	};

	it("imports a CSV: new, updated and skipped rows", async () => {
		const existing = await createContact({
			whatsapp: "48999880001",
			tags: ["vip"],
		});
		const res = await upload(
			csvForm(
				"﻿NOME;WHATSAPP;TAGS\nCarlos Planilha;(48) 99988-0001;padaria\nDiana Planilha;48999880002;açougue|vip\nX;48999880003;\n",
			),
		);
		expect(res.status).toBe(200);
		expect(((await res.json()) as Body<unknown>).data).toEqual({
			imported: 1,
			updated: 1,
			skipped: [
				{ row: 4, reason: "Nome ausente ou com menos de 3 caracteres." },
			],
		});
		const updated = (await get(`/v1/contacts/${existing.id}`))
			.body as unknown as Body<ContactItem>;
		expect(updated.data.tags).toEqual(["vip", "padaria"]);
		const created = (await get("/v1/contacts?search=Diana")).body.data[0];
		expect(created).toMatchObject({
			source: "import",
			consent: true,
			tags: ["açougue", "vip"],
		});
	});

	it("400 on file for a PDF and on storeId for an inactive store; 401 and 400 without a file", async () => {
		const pdf = await upload(csvForm("%PDF", STORE, "relatorio.pdf"));
		expect(pdf.status).toBe(400);
		expect(((await pdf.json()) as Problem).errors?.[0]?.path).toBe("file");
		const closed = await upload(
			csvForm("NOME;WHATSAPP\nAna;48999880009\n", CLOSED),
		);
		expect(((await closed.json()) as Problem).errors?.[0]?.path).toBe(
			"storeId",
		);
		const anonymous = await upload(csvForm("x"), {});
		expect(anonymous.status).toBe(401);
		await anonymous.text();
		const form = new FormData();
		form.set("storeId", STORE);
		const missing = await upload(form);
		expect(missing.status).toBe(400);
		await missing.text();
	});
});
