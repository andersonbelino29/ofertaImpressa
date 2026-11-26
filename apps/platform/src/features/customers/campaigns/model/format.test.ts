import { describe, expect, it } from "vitest";
import {
	formatDateTime,
	isFutureInput,
	isoToLocalInput,
	localInputToIso,
	nextSlotInput,
	parseWhatsappLine,
	previewText,
} from "./format";

describe("dates in Brasília", () => {
	it("formats ISO as dd/mm/aaaa hh:mm", () => {
		expect(formatDateTime("2026-11-10T18:30:00.000Z")).toBe("10/11/2026 15:30");
	});

	it("converts datetime-local (Brasília) to ISO and back", () => {
		expect(localInputToIso("2026-11-10T15:30")).toBe(
			"2026-11-10T18:30:00.000Z",
		);
		expect(isoToLocalInput("2026-11-10T18:30:00.000Z")).toBe(
			"2026-11-10T15:30",
		);
		expect(isoToLocalInput(null)).toBe("");
		expect(localInputToIso("")).toBeNull();
		expect(localInputToIso("2026-13-45T99:99")).toBeNull();
	});

	it("knows future values and proposes the next slot", () => {
		const now = new Date("2026-11-10T18:10:00.000Z");
		expect(isFutureInput("2026-11-10T15:11", now)).toBe(true);
		expect(isFutureInput("2026-11-10T15:10", now)).toBe(false);
		expect(isFutureInput("", now)).toBe(false);
		expect(nextSlotInput(now)).toBe("2026-11-10T16:00");
		expect(isFutureInput(nextSlotInput(), new Date())).toBe(true);
	});
});

describe("parseWhatsappLine", () => {
	it("splits bold, italic, strike and placeholders", () => {
		expect(
			parseWhatsappLine("Olá [NOME], *picanha* _hoje_ ~R$ 99~ no [LOJA]"),
		).toEqual([
			{ text: "Olá " },
			{ text: "[NOME]", placeholder: true },
			{ text: ", " },
			{ text: "picanha", bold: true },
			{ text: " " },
			{ text: "hoje", italic: true },
			{ text: " " },
			{ text: "R$ 99", strike: true },
			{ text: " no " },
			{ text: "[LOJA]", placeholder: true },
		]);
		expect(parseWhatsappLine("sem * fechamento")).toEqual([
			{ text: "sem * fechamento" },
		]);
		expect(parseWhatsappLine("")).toEqual([]);
	});

	it("previews with example values", () => {
		expect(
			previewText("[NOME] no [LOJA], [NOME]", {
				name: "Maria",
				storeName: "Centro",
			}),
		).toBe("Maria no Centro, Maria");
	});
});
