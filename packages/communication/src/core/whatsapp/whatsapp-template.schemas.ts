import { z } from "zod";
import { TEMPLATE_CATEGORIES } from "./whatsapp-template";

export const TEMPLATE_BODY_MAX = 1024;
export const TEMPLATE_NAME_MAX = 60;
const REQUIRED = "Informe nome, categoria e texto do modelo.";

export const whatsappTemplateInputSchema = z
	.object({
		name: z
			.string(REQUIRED)
			.trim()
			.min(1, REQUIRED)
			.max(TEMPLATE_NAME_MAX, "Use até 60 caracteres no nome do modelo.")
			.regex(
				/^[a-z0-9_]+$/,
				"Use só letras minúsculas, números e _ no nome do modelo.",
			),
		category: z.enum(TEMPLATE_CATEGORIES, REQUIRED),
		language: z
			.string()
			.regex(/^[a-z]{2}(_[A-Z]{2})?$/, "Informe um idioma válido, como pt_BR.")
			.optional()
			.describe("Meta language code (default pt_BR)"),
		body: z
			.string(REQUIRED)
			.trim()
			.min(1, REQUIRED)
			.max(TEMPLATE_BODY_MAX, "Use até 1.024 caracteres no texto do modelo."),
	})
	.meta({ id: "WhatsappTemplateInput" });

export type WhatsappTemplateInput = z.infer<typeof whatsappTemplateInputSchema>;

export const whatsappConnectInputSchema = z
	.object({
		mode: z.enum(["normal", "coexistence"], "Escolha o modo de conexão."),
	})
	.meta({ id: "WhatsappConnectInput" });

export type WhatsappConnectInput = z.infer<typeof whatsappConnectInputSchema>;
