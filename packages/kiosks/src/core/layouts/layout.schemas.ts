import { z } from "zod";
import { LAYOUT_LIMITS, LAYOUT_STYLES } from "./layout";

export const TITLE_AND_BUTTON_REQUIRED = "Preencha o título e o botão.";

const hexColor = (label: string) =>
	z
		.string({ error: `Informe a ${label}.` })
		.regex(/^#[0-9a-fA-F]{6}$/, {
			error: `Use uma ${label} no formato #RRGGBB.`,
		})
		.transform((value) => value.toLowerCase());

export const layoutInputSchema = z
	.object({
		storeId: z.uuid({ error: "Selecione a loja." }),
		kioskId: z.uuid({ error: "Totem inválido." }).nullish(),
		style: z.enum(LAYOUT_STYLES, { error: "Escolha a composição." }),
		title: z
			.string({ error: TITLE_AND_BUTTON_REQUIRED })
			.trim()
			.min(1, { error: TITLE_AND_BUTTON_REQUIRED })
			.max(LAYOUT_LIMITS.title, {
				error: `Use até ${LAYOUT_LIMITS.title} caracteres.`,
			}),
		message: z
			.string()
			.trim()
			.max(LAYOUT_LIMITS.message, {
				error: `Use até ${LAYOUT_LIMITS.message} caracteres.`,
			})
			.default(""),
		buttonLabel: z
			.string({ error: TITLE_AND_BUTTON_REQUIRED })
			.trim()
			.min(1, { error: TITLE_AND_BUTTON_REQUIRED })
			.max(LAYOUT_LIMITS.buttonLabel, {
				error: `Use até ${LAYOUT_LIMITS.buttonLabel} caracteres.`,
			}),
		primaryColor: hexColor("cor principal"),
		secondaryColor: hexColor("cor de apoio"),
		logoUrl: z
			.string()
			.trim()
			.max(2048)
			.nullish()
			.transform((value) => value || null),
	})
	.meta({ id: "KioskLayoutInput" });

export const layoutQuerySchema = z.object({
	storeId: z.uuid({ error: "Selecione a loja." }),
	kioskId: z.uuid().nullish(),
});

export type LayoutInput = z.input<typeof layoutInputSchema>;
export type ParsedLayoutInput = z.output<typeof layoutInputSchema>;
