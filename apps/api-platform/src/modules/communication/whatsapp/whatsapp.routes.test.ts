import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import {
	addTemplate,
	createTestCommunicationOnDb,
	type TestCommunicationOnDb,
} from "@offer-hub/communication/testing";
import type { Problem } from "@offer-hub/http";
import { createAreaFixture } from "../../../testing/area-fixture";
import { communicationModule } from "../communication.module";

type Body<T> = { data: T };
type Status = {
	configured: boolean;
	status: string;
	mode: string | null;
	phoneNumber: string | null;
	connectedAt: string | null;
};
type Session = {
	publishableKey: string;
	mode: string;
	webhookUrl: string;
	metadata: { organizationId: string };
};
type Template = { id: string; name: string; status: string; body: string };

let comm: TestCommunicationOnDb;
const f = await createAreaFixture((t) => {
	comm = createTestCommunicationOnDb(t.db);
	return communicationModule({ auth: t.auth, communication: comm });
});
afterAll(() => f.close());

const owner = f.owner.bearer;
let member: Record<string, string>;
const json = async <T>(res: Response) => (await res.json()) as T;

beforeAll(async () => {
	member = (await f.joinAs("member@acme.com", "member")).bearer;
});

describe("/v1/whatsapp: connection", () => {
	it("401 without credentials; a member reads `not_connected`", async () => {
		const anonymous = await f.call("/v1/whatsapp");
		expect(anonymous.status).toBe(401);
		await anonymous.json();
		const res = await f.call("/v1/whatsapp", { headers: member });
		expect(res.status).toBe(200);
		expect((await json<Body<Status>>(res)).data).toEqual({
			configured: true,
			status: "not_connected",
			mode: null,
			phoneNumber: null,
			connectedAt: null,
		});
	});

	it("connect-session: 403 for a member, 400 for a bad mode", async () => {
		const forbidden = await f.send(
			"POST",
			"/v1/whatsapp/connect-session",
			member,
			{
				mode: "normal",
			},
		);
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const bad = await f.send("POST", "/v1/whatsapp/connect-session", owner, {
			mode: "other",
		});
		expect(bad.status).toBe(400);
		expect((await json<Problem>(bad)).errors?.[0]?.path).toBe("mode");
	});

	it("starts pending, connects through the webhook, refuses a second number", async () => {
		const res = await f.send("POST", "/v1/whatsapp/connect-session", owner, {
			mode: "coexistence",
		});
		expect(res.status).toBe(200);
		const session = (await json<Body<Session>>(res)).data;
		expect(session).toMatchObject({
			publishableKey: "pk_live_test",
			mode: "coexistence",
			metadata: { organizationId: f.owner.organizationId },
		});
		expect(session.webhookUrl).toStartWith(
			"https://api.example.com/v1/webhooks/dapi/",
		);

		const pending = await f.call("/v1/whatsapp", { headers: member });
		expect((await json<Body<Status>>(pending)).data.status).toBe("pending");

		const hook = await f.send(
			"POST",
			new URL(session.webhookUrl).pathname,
			{},
			{
				event: "session.created",
				sessionId: "cloud-conn-7",
				data: { connectionId: "conn-7", phoneNumber: "+5511977776666" },
			},
		);
		expect(hook.status).toBe(200);
		await hook.json();

		const connected = await f.call("/v1/whatsapp", { headers: member });
		expect((await json<Body<Status>>(connected)).data).toMatchObject({
			status: "connected",
			mode: "coexistence",
			phoneNumber: "+5511977776666",
		});

		const again = await f.send("POST", "/v1/whatsapp/connect-session", owner, {
			mode: "normal",
		});
		expect(again.status).toBe(409);
		await again.json();
	});

	it("DELETE: 403 for a member; an owner disconnects on D-API", async () => {
		const forbidden = await f.send("DELETE", "/v1/whatsapp", member);
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const res = await f.send("DELETE", "/v1/whatsapp", owner);
		expect(res.status).toBe(200);
		expect((await json<Body<Status>>(res)).data.status).toBe("disconnected");
		expect(comm.gateway.disconnected).toEqual(["conn-7"]);
		const missing = await f.send("DELETE", "/v1/whatsapp", owner);
		expect(missing.status).toBe(200);
		await missing.json();
	});
});

describe("/v1/whatsapp/templates", () => {
	const input = {
		name: "quinta_da_carne",
		category: "marketing",
		body: "Olá [NOME]! Ofertas no [LOJA].",
	};

	it("409 to create without a connected number", async () => {
		const res = await f.send("POST", "/v1/whatsapp/templates", owner, input);
		expect(res.status).toBe(409);
		await res.json();
		const sync = await f.send("POST", "/v1/whatsapp/templates/sync", owner);
		expect(sync.status).toBe(409);
		await sync.json();
	});

	it("creates, lists, syncs and deletes with a connected number", async () => {
		await comm.uow.repos.whatsappConnections.save({
			organizationId: f.owner.organizationId,
			mode: "normal",
			status: "connected",
			connectionId: "conn-7",
			phoneNumber: "+5511977776666",
			webhookTokenHash: "hash",
			connectedAt: comm.clock.now(),
			createdAt: comm.clock.now(),
			updatedAt: comm.clock.now(),
		});

		const forbidden = await f.send(
			"POST",
			"/v1/whatsapp/templates",
			member,
			input,
		);
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const invalid = await f.send("POST", "/v1/whatsapp/templates", owner, {
			...input,
			name: "Nome Ruim",
		});
		expect(invalid.status).toBe(400);
		expect((await json<Problem>(invalid)).errors?.[0]?.path).toBe("name");

		const res = await f.send("POST", "/v1/whatsapp/templates", owner, input);
		expect(res.status).toBe(201);
		const template = (await json<Body<Template>>(res)).data;
		expect(template).toMatchObject({
			name: "quinta_da_carne",
			status: "pending",
			body: input.body,
		});
		expect(comm.gateway.created).toHaveLength(1);

		const duplicate = await f.send(
			"POST",
			"/v1/whatsapp/templates",
			owner,
			input,
		);
		expect(duplicate.status).toBe(409);
		await duplicate.json();

		comm.gateway.remoteTemplates = [
			{ name: "quinta_da_carne", language: "pt_BR", status: "APPROVED" },
		];
		const synced = await f.send("POST", "/v1/whatsapp/templates/sync", owner);
		expect(synced.status).toBe(200);
		expect((await json<Body<Template[]>>(synced)).data[0]?.status).toBe(
			"approved",
		);

		const list = await f.call("/v1/whatsapp/templates", { headers: member });
		expect((await json<Body<Template[]>>(list)).data).toHaveLength(1);

		const denied = await f.send(
			"DELETE",
			`/v1/whatsapp/templates/${template.id}`,
			member,
		);
		expect(denied.status).toBe(403);
		await denied.json();
		const removed = await f.send(
			"DELETE",
			`/v1/whatsapp/templates/${template.id}`,
			owner,
		);
		expect(removed.status).toBe(204);
		expect(comm.gateway.deleted).toEqual([
			{ connectionId: "conn-7", name: "quinta_da_carne" },
		]);
		const gone = await f.send(
			"DELETE",
			`/v1/whatsapp/templates/${template.id}`,
			owner,
		);
		expect(gone.status).toBe(404);
		await gone.json();
		const bad = await f.send("DELETE", "/v1/whatsapp/templates/nope", owner);
		expect(bad.status).toBe(400);
		await bad.json();
	});

	it("lists what other tests added, newest first", async () => {
		await addTemplate(comm, f.owner.organizationId, { name: "primeira" });
		const list = await f.call("/v1/whatsapp/templates", { headers: owner });
		expect(
			(await json<Body<Template[]>>(list)).data.map((t) => t.name),
		).toEqual(["primeira"]);
	});
});
