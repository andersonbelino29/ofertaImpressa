import { DomainError } from "@offer-hub/kernel";

export const AI_ERRORS = {
	ai_not_configured: {
		status: 503,
		message:
			"IA não configurada: adicione GEMINI_API_KEY no ambiente da API e reinicie o servidor.",
	},
	ai_rate_limited: {
		status: 429,
		message: "A IA atingiu o limite de uso. Aguarde e tente novamente.",
	},
	ai_key_rejected: {
		status: 503,
		message: "A chave da IA foi recusada. Confira GEMINI_API_KEY.",
	},
	ai_model_unavailable: {
		status: 503,
		message:
			"O modelo da IA não está disponível. Confira GEMINI_MODEL ou remova essa variável para seleção automática.",
	},
	ai_unavailable: {
		status: 503,
		message: "A IA está indisponível. Tente novamente em instantes.",
	},
	ai_empty_response: {
		status: 502,
		message: "A IA não retornou texto. Reformule o pedido e tente novamente.",
	},
	ai_invalid_response: {
		status: 502,
		message: "A IA respondeu em um formato inesperado. Tente novamente.",
	},
} as const;

export type AiErrorCode = keyof typeof AI_ERRORS;

/** A model failure the UI can show as is (`message` is in Portuguese). */
export function aiError(code: AiErrorCode, details?: Record<string, unknown>) {
	const { status, message } = AI_ERRORS[code];
	return new DomainError(code, message, { status, details, fix: message });
}
