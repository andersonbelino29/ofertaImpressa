import type { z } from "zod";
import { aiError } from "./ai-error";

/** Strips Markdown fences the model sometimes adds around JSON. */
export function stripFences(text: string): string {
	const trimmed = text.trim();
	const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
	return fenced?.[1] ?? trimmed;
}

/** Parses and validates the model output; `ai_invalid_response` otherwise. */
export function parseJsonOutput<T>(text: string, schema: z.ZodType<T>): T {
	let value: unknown;
	try {
		value = JSON.parse(stripFences(text));
	} catch {
		throw aiError("ai_invalid_response", { reason: "not_json" });
	}
	const result = schema.safeParse(value);
	if (!result.success) {
		throw aiError("ai_invalid_response", {
			reason: "schema",
			issues: result.error.issues.length,
		});
	}
	return result.data;
}
