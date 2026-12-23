import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import {
	connectWhatsapp,
	createTestCommunicationOnDb,
	type TestCommunicationOnDb,
} from "@offer-hub/communication/testing";
import type { Problem } from "@offer-hub/http";
import { createAreaFixture } from "../../../testing/area-fixture";
import { communicationModule } from "../communication.module";

type Body<T> = { data: T };
type Message = {
	id: string;
	direction: string;
	kind: string;
	body: string;
	status: string;
	aiGenerated: boolean;
	createdAt: string;
};

let comm: TestCommunicationOnDb;
const f = await createAreaFixture((t) => {
	comm = createTestCommunicationOnDb(t.db);
	return communicationModule({ auth: t.auth, communication: comm });
});
afterAll(() => f.close());

const owner = f.owner.bearer;
let member: Record<string, string>;
let contactId: string;

const json = async <T>(res: Response) => (await res.json()) as T;
const path = () => `/v1/conversations/${contactId}/messages`;

beforeAll(async () => {
	member = (await f.joinAs("member@acme.com", "member")).bearer;
	const storeId = comm.stores.add(f.owner.organizationId, "Mercado Centro").id;
	contactId = comm.contacts.add(f.owner.organizationId, {
		storeId,
		name: "Ana",
	}).contactId;
});

describe("/v1/conversations/:contactId/messages", () => {
	it("starts empty for a member", async () => {
		const res = await f.call(path(), { headers: member });
		expect(res.status).toBe(200);
		expect((await json<Body<Message[]>>(res)).data).toEqual([]);
	});

	it("POST sends a manual message, then GET shows it", async () => {
		const res = await f.send("POST", path(), owner, { body: "Olá, Ana!" });
		expect(res.status).toBe(201);
		const message = (await json<Body<Message>>(res)).data;
		expect(message).toMatchObject({
			direction: "outbound",
			kind: "manual",
			body: "Olá, Ana!",
			status: "sent",
			aiGenerated: false,
		});
		const list = await f.call(path(), { headers: owner });
		expect((await json<Body<Message[]>>(list)).data).toEqual([message]);
		const touched = comm.contacts.contacts.find(
			(c) => c.contactId === contactId,
		);
		expect(touched?.lastMessageAt).not.toBeNull();
	});

	it("401, 403 for a member's POST, 400 for an empty body", async () => {
		const anonymous = await f.call(path());
		expect(anonymous.status).toBe(401);
		await anonymous.json();
		const forbidden = await f.send("POST", path(), member, { body: "Oi" });
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const empty = await f.send("POST", path(), owner, { body: "" });
		expect(empty.status).toBe(400);
		expect((await json<Problem>(empty)).errors?.[0]?.path).toBe("body");
	});

	it("409 outside the 24h window once WhatsApp is connected", async () => {
		await connectWhatsapp(comm, f.owner.organizationId);
		const res = await f.send("POST", path(), owner, { body: "Oi de novo" });
		expect(res.status).toBe(409);
		expect((await json<Problem>(res)).code).toBe("outside_window");
	});

	it("404 for an unknown contact", async () => {
		const res = await f.call(
			`/v1/conversations/${crypto.randomUUID()}/messages`,
			{
				headers: owner,
			},
		);
		expect(res.status).toBe(404);
		await res.json();
		const post = await f.send(
			"POST",
			`/v1/conversations/${crypto.randomUUID()}/messages`,
			owner,
			{ body: "Oi" },
		);
		expect(post.status).toBe(404);
		await post.json();
	});
});
