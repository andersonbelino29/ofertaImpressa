import { describe, expect, it } from "bun:test";
import {
	journeyInputSchema,
	printStatusInputSchema,
	simulationJourneyInputSchema,
} from "./journey.schemas";

const id = "0198a8d1-7f00-7000-8000-000000000001";

describe("journeyInputSchema", () => {
	it("accepts a choice with optional contact data", () => {
		expect(journeyInputSchema.parse({ id, choice: "no" })).toEqual({
			id,
			choice: "no",
		});
	});

	it("explains an invalid answer", () => {
		const result = journeyInputSchema.safeParse({ id, choice: "SIM" });
		expect(result.error?.issues[0]?.message).toBe("Resposta inválida.");
	});

	it("needs the journey id", () => {
		const result = journeyInputSchema.safeParse({ choice: "no" });
		expect(result.error?.issues[0]?.message).toBe(
			"Identificador da impressão obrigatório.",
		);
	});
});

describe("simulationJourneyInputSchema", () => {
	it("adds the simulated store and optional kiosk", () => {
		expect(
			simulationJourneyInputSchema.safeParse({ id, choice: "no", storeId: id })
				.success,
		).toBe(true);
		expect(
			simulationJourneyInputSchema.safeParse({ id, choice: "no" }).success,
		).toBe(false);
	});
});

describe("printStatusInputSchema", () => {
	it("only submitted, failed or unknown", () => {
		expect(
			printStatusInputSchema.safeParse({ status: "submitted" }).success,
		).toBe(true);
		expect(
			printStatusInputSchema.safeParse({ status: "printed" }).error?.issues[0]
				?.message,
		).toBe("Status inválido.");
	});
});
