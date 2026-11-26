import type { z } from "zod";

export type Attachment = {
	/** e.g. `application/pdf`, `image/png` */
	mimeType: string;
	dataBase64: string;
};

export type TextRequest = {
	/** Rules for the model (never customer data). */
	system?: string;
	prompt: string;
	temperature?: number;
	maxOutputTokens?: number;
	attachments?: Attachment[];
};

export type JsonRequest<T> = TextRequest & {
	/** Validates (and types) what the model returns. */
	schema: z.ZodType<T>;
	/** Optional JSON Schema sent to the provider to constrain the output. */
	jsonSchema?: Record<string, unknown>;
};

/**
 * A language model, as the areas see it. Implementations: Gemini, the
 * "not configured" one and the fake in `/testing`. Every failure is an
 * `AiError` with a message the screen can show as is.
 */
export interface TextModel {
	readonly provider: string;
	/** The model actually used, `null` while unknown or when not configured. */
	readonly model: string | null;
	isConfigured(): boolean;
	generateText(request: TextRequest): Promise<string>;
	generateJson<T>(request: JsonRequest<T>): Promise<T>;
}

export type AiStatus = {
	configured: boolean;
	provider: string;
	model: string | null;
};

export function statusOf(model: TextModel): AiStatus {
	return {
		configured: model.isConfigured(),
		provider: model.provider,
		model: model.model,
	};
}
