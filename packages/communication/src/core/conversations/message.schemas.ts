import { z } from "zod";

export const MESSAGE_BODY_MAX = 4096;
const REQUIRED = "Digite uma mensagem.";

export const manualMessageInputSchema = z
	.object({
		body: z
			.string(REQUIRED)
			.trim()
			.min(1, REQUIRED)
			.max(MESSAGE_BODY_MAX, "Use até 4.096 caracteres na mensagem."),
	})
	.meta({ id: "ManualMessageInput" });

export type ManualMessageInput = z.infer<typeof manualMessageInputSchema>;
