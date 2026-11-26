import { z } from "zod";
import { JOURNEY_CHOICES, PRINT_STATUSES } from "./journey";

export const INVALID_CHOICE = "Resposta inválida.";

export const journeyInputSchema = z
	.object({
		id: z.uuid({ error: "Identificador da impressão obrigatório." }),
		choice: z.enum(JOURNEY_CHOICES, { error: INVALID_CHOICE }),
		name: z.string().max(200).nullish(),
		whatsapp: z.string().max(40).nullish(),
		consent: z.boolean().nullish(),
		/** `offers.fingerprint` of the snapshot the customer saw. */
		fingerprint: z.string().max(200).nullish(),
	})
	.meta({ id: "JourneyInput" });

export const simulationJourneyInputSchema = journeyInputSchema
	.extend({
		storeId: z.uuid({ error: "Selecione a loja." }),
		kioskId: z.uuid().nullish(),
	})
	.meta({ id: "SimulationJourneyInput" });

export const printStatusInputSchema = z
	.object({
		status: z.enum(PRINT_STATUSES, { error: "Status inválido." }),
	})
	.meta({ id: "PrintStatusInput" });

export type JourneyInput = z.infer<typeof journeyInputSchema>;
export type SimulationJourneyInput = z.infer<
	typeof simulationJourneyInputSchema
>;
