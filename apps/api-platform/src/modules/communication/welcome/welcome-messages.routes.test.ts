import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { DEFAULT_WELCOME_MESSAGE } from "@offer-hub/communication";
import {
	createTestCommunicationOnDb,
	type TestCommunicationOnDb,
} from "@offer-hub/communication/testing";
import type { Problem } from "@offer-hub/http";
import { createAreaFixture } from "../../../testing/area-fixture";
import { communicationModule } from "../communication.module";

type Body<T> = { data: T };
type Welcome = {
	storeId: string;
	body: string;
	isDefault: boolean;
	updatedAt: string | null;
};

let comm: TestCommunicationOnDb;
const f = await createAreaFixture((t) => {
	comm = createTestCommunicationOnDb(t.db);
	return communicationModule({ auth: t.auth, communication: comm });
});
afterAll(() => f.close());

const owner = f.owner.bearer;
let member: Record<string, string>;
let storeId: string;

const json = async <T>(res: Response) => (await res.json()) as T;

beforeAll(async () => {
	member = (await f.joinAs("member@acme.com", "member")).bearer;
	storeId = comm.stores.add(f.owner.organizationId, "Mercado Centro").id;
});

describe("GET/PUT /v1/welcome-messages/:storeId", () => {
	it("returns the default text for a member while nothing was saved", async () => {
		const res = await f.call(`/v1/welcome-messages/${storeId}`, {
			headers: member,
		});
		expect(res.status).toBe(200);
		expect((await json<Body<Welcome>>(res)).data).toEqual({
			storeId,
			body: DEFAULT_WELCOME_MESSAGE,
			isDefault: true,
			updatedAt: null,
		});
	});

	it("404 for an unknown store, 401 without credentials", async () => {
		const res = await f.call(`/v1/welcome-messages/${crypto.randomUUID()}`, {
			headers: owner,
		});
		expect(res.status).toBe(404);
		await res.json();
		const anonymous = await f.call(`/v1/welcome-messages/${storeId}`);
		expect(anonymous.status).toBe(401);
		await anonymous.json();
	});

	it("saves for an owner; 403 for a member; 400 for an empty text", async () => {
		const forbidden = await f.send(
			"PUT",
			`/v1/welcome-messages/${storeId}`,
			member,
			{
				body: "Oi",
			},
		);
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const empty = await f.send(
			"PUT",
			`/v1/welcome-messages/${storeId}`,
			owner,
			{ body: " " },
		);
		expect(empty.status).toBe(400);
		expect((await json<Problem>(empty)).errors?.[0]).toMatchObject({
			path: "body",
			message: "Informe a mensagem de boas-vindas.",
		});
		const res = await f.send("PUT", `/v1/welcome-messages/${storeId}`, owner, {
			body: "Oi [NOME], bem-vindo ao [LOJA]!",
		});
		expect(res.status).toBe(200);
		const saved = (await json<Body<Welcome>>(res)).data;
		expect(saved).toMatchObject({
			body: "Oi [NOME], bem-vindo ao [LOJA]!",
			isDefault: false,
		});
		expect(saved.updatedAt).not.toBeNull();
		const get = await f.call(`/v1/welcome-messages/${storeId}`, {
			headers: member,
		});
		expect((await json<Body<Welcome>>(get)).data).toEqual(saved);
	});
});

describe("POST /v1/welcome-messages/improve", () => {
	it("returns the improved text", async () => {
		comm.model.reply("Oi [NOME]! Que bom ter você no [LOJA].");
		const res = await f.send("POST", "/v1/welcome-messages/improve", owner, {
			body: "Olá [NOME] do [LOJA]",
		});
		expect(res.status).toBe(200);
		expect((await json<Body<{ body: string }>>(res)).data).toEqual({
			body: "Oi [NOME]! Que bom ter você no [LOJA].",
		});
	});

	it("502 when the model drops a placeholder", async () => {
		comm.model.reply("Oi Ana!");
		const res = await f.send("POST", "/v1/welcome-messages/improve", owner, {
			body: "Olá [NOME] do [LOJA]",
		});
		expect(res.status).toBe(502);
		await res.json();
	});

	it("400 over 6000 chars, 403 for a member", async () => {
		const long = await f.send("POST", "/v1/welcome-messages/improve", owner, {
			body: "x".repeat(6001),
		});
		expect(long.status).toBe(400);
		expect((await json<Problem>(long)).errors?.[0]?.message).toBe(
			"Informe uma mensagem com até 6.000 caracteres.",
		);
		const res = await f.send("POST", "/v1/welcome-messages/improve", member, {
			body: "x",
		});
		expect(res.status).toBe(403);
		await res.json();
	});
});
