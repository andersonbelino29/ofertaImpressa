import {
	JOURNEY_CHOICES,
	PRINT_STATUSES,
	printStatusInputSchema,
	type RecordedJourney,
} from "@offer-hub/kiosks";
import { z } from "zod";

export const journeyIdParamsSchema = z.object({ id: z.uuid() });

export const recordedJourneySchema = z
	.object({
		journeyId: z.uuid(),
		choice: z
			.enum(JOURNEY_CHOICES)
			.describe(
				"Stored answer: `yes` with a number already in the store becomes `registered`",
			),
		newContact: z.boolean(),
		receipt: z.object({
			html: z.string().describe("Full HTML document for the thermal printer"),
			paperWidth: z.union([z.literal(58), z.literal(80)]),
		}),
	})
	.meta({ id: "RecordedJourney" });

export const printStatusResultSchema = z
	.object({ journeyId: z.uuid(), printStatus: z.enum(PRINT_STATUSES) })
	.meta({ id: "JourneyPrintStatus" });

export const simulationQuerySchema = z.object({
	storeId: z.uuid({ error: "Selecione a loja." }),
	kioskId: z.uuid().optional(),
});

export const simulationPrintStatusInputSchema = printStatusInputSchema
	.extend({
		storeId: z.uuid({ error: "Selecione a loja." }),
		kioskId: z.uuid().nullish(),
	})
	.meta({ id: "SimulationPrintStatusInput" });

export function toRecordedJourneyResponse(
	journey: RecordedJourney,
): z.infer<typeof recordedJourneySchema> {
	return {
		journeyId: journey.journeyId,
		choice: journey.choice,
		newContact: journey.newContact,
		receipt: journey.receipt,
	};
}
