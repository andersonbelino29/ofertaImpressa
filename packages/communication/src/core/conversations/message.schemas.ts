import { z } from "zod";

export const MESSAGE_BODY_MAX = 4096;
const REQUIRED = "Digite uma mensagem.";

export const manualMessageInputSchema = z
	.object({
		body: z
			.string(REQUIRED)
			.trim()
			.min(1, REQUIRED)
			.max(MESSAGE_BODY_MAX, "Use até 4.096 caracteres na mensagem.")
			.optional(),
		templateId: z
			.uuid()
			.optional()
			.describe(
				"WhatsApp template to send instead of free text (required outside the 24h window)",
			),
	})
	.refine((input) => input.body !== undefined || input.templateId, {
		message: REQUIRED,
		path: ["body"],
	})
	.meta({ id: "ManualMessageInput" });

export type ManualMessageInput = z.infer<typeof manualMessageInputSchema>;
