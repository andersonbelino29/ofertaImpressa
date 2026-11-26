import { describe, expect, it } from "vitest";
import {
	canConfirmName,
	canConfirmPhone,
	KEYPAD,
	LETTER_ROWS,
} from "./keyboard";

describe("keyboard layouts", () => {
	it("QWERTY with Ç and the 3×4 keypad", () => {
		expect(LETTER_ROWS.map((row) => row.join(""))).toEqual([
			"QWERTYUIOP",
			"ASDFGHJKLÇ",
			"ZXCVBNM",
		]);
		expect(KEYPAD).toEqual([
			"1",
			"2",
			"3",
			"4",
			"5",
			"6",
			"7",
			"8",
			"9",
			"backspace",
			"0",
			"ok",
		]);
	});

	it("OK rules", () => {
		expect(canConfirmName("AN")).toBe(false);
		expect(canConfirmName("ANA")).toBe(true);
		expect(canConfirmPhone("4899999123")).toBe(false);
		expect(canConfirmPhone("48999991234")).toBe(true);
	});
});
