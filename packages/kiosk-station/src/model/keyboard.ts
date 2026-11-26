import { isValidName, PHONE_DIGITS } from "./masks";

/** On-screen QWERTY (with Ç), as in the MVP. */
export const LETTER_ROWS = [
	["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
	["A", "S", "D", "F", "G", "H", "J", "K", "L", "Ç"],
	["Z", "X", "C", "V", "B", "N", "M"],
] as const;

export type KeypadKey =
	| "1"
	| "2"
	| "3"
	| "4"
	| "5"
	| "6"
	| "7"
	| "8"
	| "9"
	| "0"
	| "backspace"
	| "ok";

/** 3×4 numeric keypad: 1–9, APAGAR, 0, OK. */
export const KEYPAD: readonly KeypadKey[] = [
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
];

/** OK of the name keyboard: at least 3 letters. */
export function canConfirmName(name: string): boolean {
	return isValidName(name);
}

/** OK of the keypad: exactly 11 digits. */
export function canConfirmPhone(digits: string): boolean {
	return digits.length === PHONE_DIGITS;
}
