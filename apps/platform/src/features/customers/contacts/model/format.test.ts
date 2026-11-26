import { describe, expect, it } from "vitest";
import {
	formatDate,
	formatDateTime,
	formatPercent,
	formatRate,
	formatTime,
	formatWhatsapp,
	initials,
	maskWhatsappInput,
	shareOf,
} from "./format";

describe("contacts format", () => {
	it("formats dates in Brasília time", () => {
		expect(formatDate("2026-10-27T02:00:00.000Z")).toBe("26/10/2026");
		expect(formatDateTime("2026-10-27T15:05:00.000Z")).toBe(
			"27/10/2026, 12:05",
		);
		expect(formatTime("2026-10-27T15:05:00.000Z")).toBe("12:05");
	});

	it("masks a stored WhatsApp", () => {
		expect(formatWhatsapp("48997761122")).toBe("(48) 99776-1122");
	});

	it("masks while typing, dropping +55 and extra digits", () => {
		expect(maskWhatsappInput("4899")).toBe("(48) 99");
		expect(maskWhatsappInput("+55 48 99776-1122")).toBe("(48) 99776-1122");
		expect(maskWhatsappInput("489977611229999")).toBe("(48) 99776-1122");
	});

	it("formats shares with one decimal and a dot", () => {
		expect(formatPercent(1, 3)).toBe("33,3%");
		expect(formatPercent(0, 0)).toBe("0,0%");
		expect(formatRate(25)).toBe("25,0%");
		expect(formatRate(44.444)).toBe("44,4%");
		expect(shareOf(1, 4)).toBe(25);
		expect(shareOf(1, 0)).toBe(0);
		expect(shareOf(5, 4)).toBe(100);
	});

	it("builds initials", () => {
		expect(initials("Carlos Alberto Santos")).toBe("CS");
		expect(initials("Ana")).toBe("A");
		expect(initials("  ")).toBe("");
	});
});
