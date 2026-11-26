import { createGeminiTextModel } from "./gemini/gemini-model";
import type { TextModel } from "./text-model";
import { createUnavailableTextModel } from "./unavailable-model";

export type AiConfig = {
	GEMINI_API_KEY?: string;
	GEMINI_MODEL?: string;
};

/** Gemini when a key is configured; otherwise every call says "IA não configurada". */
export function createTextModel(config: AiConfig): TextModel {
	const apiKey = config.GEMINI_API_KEY?.trim();
	if (!apiKey) return createUnavailableTextModel();
	return createGeminiTextModel({
		apiKey,
		model: config.GEMINI_MODEL?.trim() || undefined,
	});
}
