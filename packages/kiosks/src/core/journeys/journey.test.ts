import { describe, expect, it } from "bun:test";
import { newJourney } from "../../testing";
import { contactDataOf, journeyMatches, nextPrintStatus } from "./journey";

describe("contactDataOf", () => {
	const valid = {
		name: "  Maria   da Silva ",
		whatsapp: "(48) 99999-1234",
		consent: true,
	};

	it("cleans the name and keeps 11 digits", () => {
		expect(contactDataOf(valid)).toEqual({
			name: "Maria da Silva",
			whatsapp: "48999991234",
		});
	});

	it.each([
		["without consent", { ...valid, consent: false }],
		["consent missing", { ...valid, consent: undefined }],
		["short name", { ...valid, name: "Al" }],
		["long name", { ...valid, name: "x".repeat(81) }],
		["landline", { ...valid, whatsapp: "4833334444" }],
		["no number", { ...valid, whatsapp: null }],
		["no name", { ...valid, name: null }],
	])("is null %s", (_, input) => {
		expect(contactDataOf(input)).toBeNull();
	});
});

describe("nextPrintStatus", () => {
	it.each([
		[null, "submitted", "submitted"],
		[null, "failed", "failed"],
		["failed", "submitted", "submitted"],
		["unknown", "failed", "failed"],
		["submitted", "failed", "submitted"],
		["submitted", "unknown", "submitted"],
	] as const)("%s + %s → %s", (current, incoming, expected) => {
		expect(nextPrintStatus(current, incoming)).toBe(expected);
	});
});

describe("journeyMatches", () => {
	const journey = newJourney("o", {
		storeId: "s",
		kioskId: "k",
		origin: "station",
	});

	it("needs the same store, kiosk and origin", () => {
		expect(
			journeyMatches(journey, {
				storeId: "s",
				kioskId: "k",
				origin: "station",
			}),
		).toBe(true);
		expect(
			journeyMatches(journey, {
				storeId: "x",
				kioskId: "k",
				origin: "station",
			}),
		).toBe(false);
		expect(
			journeyMatches(journey, {
				storeId: "s",
				kioskId: null,
				origin: "station",
			}),
		).toBe(false);
		expect(
			journeyMatches(journey, {
				storeId: "s",
				kioskId: "k",
				origin: "simulation",
			}),
		).toBe(false);
	});
});
