import { z } from "zod";
import {
	KIOSK_DEFAULTS,
	KIOSK_ORIENTATIONS,
	LICENSE_PLANS,
	PAYMENT_METHODS,
	PRINTER_MODELS,
} from "./kiosk";

const paperWidthSchema = z.union([z.literal(58), z.literal(80)], {
	error: "Escolha 58 ou 80 mm.",
});

const kioskFields = {
	storeId: z.uuid({ error: "Selecione a loja." }),
	name: z
		.string({ error: "Informe o nome do Totem." })
		.trim()
		.min(1, { error: "Informe o nome do Totem." })
		.max(40, { error: "Use até 40 caracteres." }),
	printerModel: z.enum(PRINTER_MODELS, {
		error: "Escolha um modelo de impressora.",
	}),
	screenInches: z
		.number({ error: "Informe as polegadas da tela." })
		.min(7, { error: "Informe entre 7 e 100 polegadas." })
		.max(100, { error: "Informe entre 7 e 100 polegadas." }),
	orientation: z.enum(KIOSK_ORIENTATIONS, { error: "Escolha a posição." }),
	paperWidth: paperWidthSchema,
};

export const kioskInputSchema = z
	.object({
		storeId: kioskFields.storeId,
		name: kioskFields.name,
		printerModel: kioskFields.printerModel.default(KIOSK_DEFAULTS.printerModel),
		screenInches: kioskFields.screenInches.default(KIOSK_DEFAULTS.screenInches),
		orientation: kioskFields.orientation.default(KIOSK_DEFAULTS.orientation),
		paperWidth: kioskFields.paperWidth.default(KIOSK_DEFAULTS.paperWidth),
	})
	.meta({ id: "KioskInput" });

export const kioskPatchSchema = z
	.object(kioskFields)
	.partial()
	.meta({ id: "KioskPatch" });

export const kioskActivationInputSchema = z
	.object({
		plan: z.enum(LICENSE_PLANS, { error: "Escolha o plano." }),
		paymentMethod: z.enum(PAYMENT_METHODS, {
			error: "Escolha a forma de pagamento.",
		}),
	})
	.meta({ id: "KioskActivationInput" });

export const kioskStatusInputSchema = z
	.object({
		status: z.enum(["active", "inactive"], {
			error: "Escolha Habilitado ou Inativo.",
		}),
	})
	.meta({ id: "KioskStatusInput" });

export type KioskInput = z.input<typeof kioskInputSchema>;
export type KioskPatchInput = z.infer<typeof kioskPatchSchema>;
export type KioskActivationInput = z.infer<typeof kioskActivationInputSchema>;
