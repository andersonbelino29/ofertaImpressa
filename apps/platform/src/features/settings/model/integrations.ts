/** `GET /v1/integrations/status` (api-platform). */
export type IntegrationsStatus = {
	ai: { configured: boolean; provider: string; model: string | null };
	erpImport: "files";
	messaging: "simulated" | "whatsapp";
};

export type AiPill = "configured" | "pending" | "loading";

export function aiPill(
	status: IntegrationsStatus | undefined,
	isLoading: boolean,
): AiPill {
	if (isLoading || !status) return "loading";
	return status.ai.configured ? "configured" : "pending";
}

const PROVIDERS: Record<string, string> = { gemini: "Gemini", none: "Gemini" };

/** "Gemini · gemini-2.5-flash" or "Gemini · Seleção automática". */
export function aiModelLine(
	status: IntegrationsStatus | undefined,
	automatic: string,
) {
	const provider = status
		? (PROVIDERS[status.ai.provider] ?? status.ai.provider)
		: "Gemini";
	return `${provider} · ${status?.ai.model ?? automatic}`;
}
