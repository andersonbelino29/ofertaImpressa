import { z } from "zod";
import { WELCOME_BODY_MAX } from "./welcome-message";

const REQUIRED = "Informe a mensagem de boas-vindas.";

export const welcomeMessageInputSchema = z
	.object({
		body: z
			.string(REQUIRED)
			.trim()
			.min(1, REQUIRED)
			.max(WELCOME_BODY_MAX, "Use até 1.000 caracteres na mensagem."),
	})
	.meta({ id: "WelcomeMessageInput" });

export type WelcomeMessageInput = z.infer<typeof welcomeMessageInputSchema>;
