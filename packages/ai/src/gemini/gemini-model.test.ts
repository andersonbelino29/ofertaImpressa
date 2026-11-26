import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { createGeminiTextModel, pickFlashModel } from "./gemini-model";

type Call = { url: string; init?: RequestInit };

function fakeFetch(...responses: (Response | Error)[]) {
	const calls: Call[] = [];
	const fn = async (url: string, init?: RequestInit) => {
		calls.push({ url, init });
		const next = responses.shift();
		if (!next) throw new Error("no response queued");
		if (next instanceof Error) throw next;
		return next;
	};
	return { fn, calls };
}

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});

const answer = (text: string) =>
	json({ candidates: [{ content: { parts: [{ text }] } }] });

describe("pickFlashModel", () => {
	it("picks the newest flash text model and skips previews, images and audio", () => {
		const gen = ["generateContent"];
		expect(
			pickFlashModel([
				{ name: "models/gemini-2.0-flash", supportedGenerationMethods: gen },
				{ name: "models/gemini-2.5-flash", supportedGenerationMethods: gen },
				{
					name: "models/gemini-2.5-flash-lite",
					supportedGenerationMethods: gen,
				},
				{
					name: "models/gemini-3.0-flash-preview",
					supportedGenerationMethods: gen,
				},
				{
					name: "models/gemini-2.5-flash-image",
					supportedGenerationMethods: gen,
				},
				{ name: "models/gemini-2.5-pro", supportedGenerationMethods: gen },
				{ name: "models/gemini-9-flash", supportedGenerationMethods: [] },
			]),
		).toBe("gemini-2.5-flash");
	});

	it("returns null when nothing fits", () => {
		expect(pickFlashModel([])).toBeNull();
		expect(pickFlashModel([{ name: "models/other" }])).toBeNull();
	});
});

describe("createGeminiTextModel", () => {
	it("uses the fixed model and sends system, prompt, attachments and config", async () => {
		const { fn, calls } = fakeFetch(answer("  Olá  "));
		const model = createGeminiTextModel({
			apiKey: "k 1",
			model: "gemini-x",
			fetch: fn,
		});
		expect(model.isConfigured()).toBe(true);
		expect(model.model).toBe("gemini-x");
		const text = await model.generateText({
			system: "regras",
			prompt: "oi",
			temperature: 0.2,
			maxOutputTokens: 10,
			attachments: [{ mimeType: "application/pdf", dataBase64: "AAA" }],
		});
		expect(text).toBe("Olá");
		expect(calls[0]?.url).toContain(
			"/models/gemini-x:generateContent?key=k%201",
		);
		const body = JSON.parse(String(calls[0]?.init?.body));
		expect(body.systemInstruction.parts[0].text).toBe("regras");
		expect(body.contents[0].parts[1].inlineData.mimeType).toBe(
			"application/pdf",
		);
		expect(body.generationConfig).toEqual({
			temperature: 0.2,
			maxOutputTokens: 10,
		});
	});

	it("auto-selects the model once and asks for JSON", async () => {
		const { fn, calls } = fakeFetch(
			json({
				models: [
					{
						name: "models/gemini-2.5-flash",
						supportedGenerationMethods: ["generateContent"],
					},
				],
			}),
			answer('```json\n{"ok":true}\n```'),
			answer('{"ok":false}'),
		);
		const model = createGeminiTextModel({ apiKey: "k", fetch: fn });
		expect(model.model).toBeNull();
		const schema = z.object({ ok: z.boolean() });
		expect(
			await model.generateJson({
				prompt: "p",
				schema,
				jsonSchema: { type: "object" },
			}),
		).toEqual({ ok: true });
		expect(await model.generateJson({ prompt: "p", schema })).toEqual({
			ok: false,
		});
		expect(model.model).toBe("gemini-2.5-flash");
		expect(calls).toHaveLength(3);
		const body = JSON.parse(String(calls[1]?.init?.body));
		expect(body.generationConfig.responseMimeType).toBe("application/json");
		expect(body.generationConfig.responseSchema).toEqual({ type: "object" });
		expect(body.systemInstruction).toBeUndefined();
	});

	it.each([
		[429, "ai_rate_limited"],
		[403, "ai_key_rejected"],
		[401, "ai_key_rejected"],
		[404, "ai_model_unavailable"],
		[500, "ai_unavailable"],
	])("maps HTTP %i to %s", async (status, code) => {
		const { fn } = fakeFetch(json({}, status));
		const model = createGeminiTextModel({ apiKey: "k", model: "m", fetch: fn });
		await expect(model.generateText({ prompt: "p" })).rejects.toMatchObject({
			code,
		});
	});

	it("fails when listing models fails or finds none", async () => {
		const listFails = createGeminiTextModel({
			apiKey: "k",
			fetch: fakeFetch(json({}, 403)).fn,
		});
		await expect(listFails.generateText({ prompt: "p" })).rejects.toMatchObject(
			{ code: "ai_key_rejected" },
		);
		const none = createGeminiTextModel({
			apiKey: "k",
			fetch: fakeFetch(json({})).fn,
		});
		await expect(none.generateText({ prompt: "p" })).rejects.toMatchObject({
			code: "ai_model_unavailable",
		});
	});

	it("maps network errors and empty answers", async () => {
		const offline = createGeminiTextModel({
			apiKey: "k",
			model: "m",
			fetch: fakeFetch(new Error("ECONNREFUSED")).fn,
		});
		await expect(offline.generateText({ prompt: "p" })).rejects.toMatchObject({
			code: "ai_unavailable",
		});
		const empty = createGeminiTextModel({
			apiKey: "k",
			model: "m",
			fetch: fakeFetch(json({ candidates: [] })).fn,
		});
		await expect(empty.generateText({ prompt: "p" })).rejects.toMatchObject({
			code: "ai_empty_response",
		});
	});
});
