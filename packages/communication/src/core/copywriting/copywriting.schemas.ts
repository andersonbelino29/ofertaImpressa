import { z } from "zod";

export const AI_INPUT_MAX = 6000;

const WELCOME_LIMIT = "Informe uma mensagem com até 6.000 caracteres.";
const CONTEXT_LIMIT =
	"Informe o contexto da campanha com até 6.000 caracteres.";

export const improveWelcomeInputSchema = z
	.object({
		body: z
			.string(WELCOME_LIMIT)
			.trim()
			.min(1, "Informe a mensagem de boas-vindas.")
			.max(AI_INPUT_MAX, WELCOME_LIMIT),
	})
	.meta({ id: "ImproveWelcomeInput" });

export const campaignCopyInputSchema = z
	.object({
		context: z
			.string(CONTEXT_LIMIT)
			.trim()
			.min(1, "Informe o contexto da campanha.")
			.max(AI_INPUT_MAX, CONTEXT_LIMIT),
	})
	.meta({ id: "CampaignCopyInput" });

export type ImproveWelcomeInput = z.infer<typeof improveWelcomeInputSchema>;
export type CampaignCopyInput = z.infer<typeof campaignCopyInputSchema>;
