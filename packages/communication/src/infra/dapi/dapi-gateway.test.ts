import { describe, expect, it } from "bun:test";
import { createDApiGateway, extractMessageId } from "./dapi-gateway";

type Call = { url: string; init: RequestInit };

function setup(reply: () => Response | Promise<Response> = () => ok({})) {
	const calls: Call[] = [];
	const gateway = createDApiGateway({
		apiKey: "key-1",
		baseUrl: "https://dapi.test/",
		fetch: (async (url: string, init: RequestInit) => {
			calls.push({ url, init });
			return reply();
		}) as unknown as typeof fetch,
	});
	return { gateway, calls };
}

const ok = (body: unknown) =>
	new Response(JSON.stringify(body), { status: 200 });
const bodyOf = (call: Call | undefined) =>
	JSON.parse(String(call?.init.body)) as unknown;

describe("D-API gateway", () => {
	it("sends text with the api key and answers the message id", async () => {
		const { gateway, calls } = setup(() =>
			ok({ success: true, data: { messageId: "wamid-1" } }),
		);
		expect(
			await gateway.sendText({ connectionId: "c 1", to: "5511", text: "Oi" }),
		).toEqual({ externalId: "wamid-1" });
		expect(calls[0]?.url).toBe("https://dapi.test/api/v1/messages/send/text");
		expect(calls[0]?.init.method).toBe("POST");
		expect(calls[0]?.init.headers).toMatchObject({
			Authorization: "key-1",
			"Content-Type": "application/json",
		});
		expect(bodyOf(calls[0])).toEqual({
			sessionId: "c 1",
			to: "5511",
			text: "Oi",
		});
	});

	it("keeps going when the response carries no message id", async () => {
		const { gateway } = setup(() => ok({ success: true }));
		expect(
			await gateway.sendText({ connectionId: "c", to: "5511", text: "Oi" }),
		).toEqual({ externalId: null });
	});

	it("sends a template with its body variables", async () => {
		const { gateway, calls } = setup(() => ok({ id: "wamid-2" }));
		expect(
			await gateway.sendTemplate({
				connectionId: "c",
				to: "5511",
				name: "oferta",
				language: "pt_BR",
				variables: ["Ana", "Loja"],
			}),
		).toEqual({ externalId: "wamid-2" });
		expect(calls[0]?.url).toBe(
			"https://dapi.test/api/v1/messages/send/template",
		);
		expect(bodyOf(calls[0])).toEqual({
			sessionId: "c",
			to: "5511",
			template: {
				name: "oferta",
				language: "pt_BR",
				bodyVariables: ["Ana", "Loja"],
			},
		});
	});

	it("lists every template, dropping malformed items", async () => {
		const { gateway, calls } = setup(() =>
			ok({
				success: true,
				data: [
					{ name: "a", language: "pt_BR", status: "APPROVED" },
					{ name: "b", language: "pt_BR" },
					{ name: 3 },
					"x",
				],
			}),
		);
		expect(await gateway.listTemplates("c/1")).toEqual([
			{ name: "a", language: "pt_BR", status: "APPROVED" },
			{ name: "b", language: "pt_BR", status: "PENDING" },
		]);
		expect(calls[0]?.url).toBe(
			"https://dapi.test/api/v1/connections/cloud-api/c%2F1/templates/all",
		);
		expect(calls[0]?.init.method).toBe("GET");
		expect(calls[0]?.init.body).toBeUndefined();
	});

	it("lists nothing when data is not an array", async () => {
		const { gateway } = setup(() => ok({ success: true }));
		expect(await gateway.listTemplates("c")).toEqual([]);
	});

	it("creates a template and answers its initial status", async () => {
		const { gateway, calls } = setup(() =>
			ok({ success: true, data: { id: "1", status: "PENDING" } }),
		);
		expect(
			await gateway.createTemplate("c", {
				name: "oferta",
				language: "pt_BR",
				category: "MARKETING",
				bodyText: "Oi {{1}}",
				bodyExample: ["Ana"],
			}),
		).toEqual({ status: "PENDING" });
		expect(bodyOf(calls[0])).toEqual({
			name: "oferta",
			language: "pt_BR",
			category: "MARKETING",
			bodyText: "Oi {{1}}",
			bodyExample: ["Ana"],
		});
	});

	it("assumes PENDING when the creation answer has no status", async () => {
		const { gateway } = setup(() => ok({ success: true }));
		expect(
			await gateway.createTemplate("c", {
				name: "x",
				language: "pt_BR",
				category: "UTILITY",
				bodyText: "Oi",
				bodyExample: [],
			}),
		).toEqual({ status: "PENDING" });
	});

	it("deletes a template by name and disconnects the session", async () => {
		const { gateway, calls } = setup();
		await gateway.deleteTemplate("c", "oferta 1");
		await gateway.disconnect("cloud-9");
		expect(calls.map((c) => [c.init.method, c.url])).toEqual([
			[
				"DELETE",
				"https://dapi.test/api/v1/connections/cloud-api/c/templates/oferta%201",
			],
			["DELETE", "https://dapi.test/api/v1/sessions/cloud-9"],
		]);
	});

	it("turns a refusal into a 502 carrying D-API's message", async () => {
		const { gateway } = setup(
			() =>
				new Response(
					JSON.stringify({ success: false, error: "NOT_CLOUD_API" }),
					{
						status: 400,
					},
				),
		);
		await expect(
			gateway.sendText({ connectionId: "c", to: "5511", text: "Oi" }),
		).rejects.toMatchObject({
			code: "whatsapp_unavailable",
			status: 502,
			message: "NOT_CLOUD_API",
		});
	});

	it("explains a refusal that has no message or json", async () => {
		const { gateway } = setup(() => new Response("oops", { status: 500 }));
		await expect(gateway.disconnect("c")).rejects.toMatchObject({
			status: 502,
			message: "O WhatsApp recusou o pedido (500).",
		});
	});

	it("treats success:false on a 200 as a refusal", async () => {
		const { gateway } = setup(() => ok({ success: false, error: "x" }));
		await expect(gateway.disconnect("c")).rejects.toMatchObject({
			message: "x",
		});
	});

	it("turns a network failure into a 502", async () => {
		const gateway = createDApiGateway({
			apiKey: "k",
			fetch: (async () => {
				throw new Error("down");
			}) as unknown as typeof fetch,
		});
		await expect(gateway.disconnect("c")).rejects.toMatchObject({
			code: "whatsapp_unavailable",
			status: 502,
		});
	});

	it("targets the production API by default", async () => {
		const calls: string[] = [];
		const gateway = createDApiGateway({
			apiKey: "k",
			fetch: (async (url: string) => {
				calls.push(url);
				return ok({});
			}) as unknown as typeof fetch,
		});
		await gateway.disconnect("c");
		expect(calls).toEqual(["https://api.d-api.cloud/api/v1/sessions/c"]);
	});
});

describe("extractMessageId", () => {
	it("finds the id wherever D-API puts it", () => {
		expect(extractMessageId({ data: { message_id: "a" } })).toBe("a");
		expect(extractMessageId({ data: { id: "b" } })).toBe("b");
		expect(extractMessageId({ data: { key: { id: "c" } } })).toBe("c");
		expect(extractMessageId({ messageId: "d" })).toBe("d");
		expect(extractMessageId({ message_id: "e" })).toBe("e");
		expect(extractMessageId({ id: "f" })).toBe("f");
	});

	it("answers null when there is none", () => {
		expect(extractMessageId(null)).toBeNull();
		expect(extractMessageId("x")).toBeNull();
		expect(extractMessageId([])).toBeNull();
		expect(extractMessageId({ data: { id: "" } })).toBeNull();
		expect(extractMessageId({ data: "x" })).toBeNull();
	});
});
