import { describe, expect, it } from "bun:test";
import {
	simulationPrintStatusInputSchema,
	toRecordedJourneyResponse,
} from "./journeys.schemas";

describe("journeys HTTP schemas", () => {
	it("maps the recorded journey", () => {
		const recorded = {
			journeyId: "j",
			choice: "no" as const,
			newContact: false,
			receipt: { html: "<p/>", paperWidth: 80 as const },
		};
		expect(toRecordedJourneyResponse(recorded)).toEqual(recorded);
	});

	it("needs the simulated store with the print status", () => {
		expect(
			simulationPrintStatusInputSchema.safeParse({ status: "submitted" })
				.success,
		).toBe(false);
	});
});
