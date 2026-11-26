import { aiError } from "../ai-error";
import { parseJsonOutput } from "../json-output";
import type { JsonRequest, TextModel, TextRequest } from "../text-model";

const API = "https://generativelanguage.googleapis.com/v1beta";
const GENERATION_TIMEOUT_MS = 45_000;
const LIST_TIMEOUT_MS = 15_000;
const EXCLUDED =
	/(image|audio|tts|live|preview|exp|embedding|thinking|vision)/i;

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export type GeminiOptions = {
	apiKey: string;
	/** Fixed model; when absent the newest `gemini-*flash*` text model is picked. */
	model?: string;
	fetch?: Fetch;
};

type GeminiModelInfo = {
	name: string;
	supportedGenerationMethods?: string[];
};

/** `models/gemini-2.5-flash` → `[2, 5]` for sorting newest first. */
function versionOf(name: string): number[] {
	const match = /gemini-(\d+(?:\.\d+)*)/.exec(name);
	return (match?.[1] ?? "0").split(".").map(Number);
}

function newerFirst(a: string, b: string) {
	const va = versionOf(a);
	const vb = versionOf(b);
	for (let i = 0; i < Math.max(va.length, vb.length); i++) {
		const diff = (vb[i] ?? 0) - (va[i] ?? 0);
		if (diff !== 0) return diff;
	}
	// plain "flash" before "flash-lite" of the same version
	return a.length - b.length;
}

/** Picks the newest flash text model from the provider's list. */
export function pickFlashModel(models: GeminiModelInfo[]): string | null {
	const names = models
		.filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
		.map((m) => m.name.replace(/^models\//, ""))
		.filter((name) => /^gemini-.*flash/.test(name) && !EXCLUDED.test(name))
		.sort(newerFirst);
	return names[0] ?? null;
}

function failureOf(status: number) {
	if (status === 429) return aiError("ai_rate_limited", { status });
	if (status === 401 || status === 403)
		return aiError("ai_key_rejected", { status });
	if (status === 404) return aiError("ai_model_unavailable", { status });
	return aiError("ai_unavailable", { status });
}

type GeminiResponse = {
	candidates?: { content?: { parts?: { text?: string }[] } }[];
};

export function createGeminiTextModel(options: GeminiOptions): TextModel {
	const fetchFn: Fetch = options.fetch ?? ((input, init) => fetch(input, init));
	let resolved: string | null = options.model ?? null;

	async function call(url: string, init: RequestInit, timeoutMs: number) {
		try {
			return await fetchFn(url, {
				...init,
				signal: AbortSignal.timeout(timeoutMs),
			});
		} catch {
			throw aiError("ai_unavailable", { reason: "network" });
		}
	}

	async function modelName(): Promise<string> {
		if (resolved) return resolved;
		const res = await call(
			`${API}/models?pageSize=200&key=${encodeURIComponent(options.apiKey)}`,
			{ method: "GET" },
			LIST_TIMEOUT_MS,
		);
		if (!res.ok) throw failureOf(res.status);
		const body = (await res.json()) as { models?: GeminiModelInfo[] };
		const picked = pickFlashModel(body.models ?? []);
		if (!picked) throw aiError("ai_model_unavailable", { reason: "none" });
		resolved = picked;
		return picked;
	}

	async function generate(
		request: TextRequest,
		json?: { schema?: Record<string, unknown> },
	): Promise<string> {
		const model = await modelName();
		const parts: Record<string, unknown>[] = [{ text: request.prompt }];
		for (const file of request.attachments ?? []) {
			parts.push({
				inlineData: { mimeType: file.mimeType, data: file.dataBase64 },
			});
		}
		const body: Record<string, unknown> = {
			contents: [{ role: "user", parts }],
			generationConfig: {
				temperature: request.temperature ?? 0.4,
				maxOutputTokens: request.maxOutputTokens ?? 4096,
				...(json
					? {
							responseMimeType: "application/json",
							...(json.schema ? { responseSchema: json.schema } : {}),
						}
					: {}),
			},
		};
		if (request.system) {
			body.systemInstruction = { parts: [{ text: request.system }] };
		}
		const res = await call(
			`${API}/models/${model}:generateContent?key=${encodeURIComponent(options.apiKey)}`,
			{
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(body),
			},
			GENERATION_TIMEOUT_MS,
		);
		if (!res.ok) throw failureOf(res.status);
		const data = (await res.json()) as GeminiResponse;
		const text = (data.candidates?.[0]?.content?.parts ?? [])
			.map((p) => p.text ?? "")
			.join("")
			.trim();
		if (!text) throw aiError("ai_empty_response");
		return text;
	}

	return {
		provider: "gemini",
		get model() {
			return resolved;
		},
		isConfigured: () => true,
		generateText: (request) => generate(request),
		async generateJson<T>(request: JsonRequest<T>): Promise<T> {
			const text = await generate(request, { schema: request.jsonSchema });
			return parseJsonOutput(text, request.schema);
		},
	};
}
