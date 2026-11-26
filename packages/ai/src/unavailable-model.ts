import { aiError } from "./ai-error";
import type { TextModel } from "./text-model";

/** Used when no key is configured: every call fails with `ai_not_configured`. */
export function createUnavailableTextModel(): TextModel {
	return {
		provider: "none",
		model: null,
		isConfigured: () => false,
		generateText: () => Promise.reject(aiError("ai_not_configured")),
		generateJson: () => Promise.reject(aiError("ai_not_configured")),
	};
}
