import { describe, expect, it } from "vitest";
import {
	appendDigit,
	appendNameChar,
	backspace,
	canSubmitForm,
	isValidName,
	isValidWhatsapp,
	maskWhatsapp,
} from "./masks";

describe("maskWhatsapp", () => {
	it.each([
		["", ""],
		["4", "(4"],
		["48", "(48"],
		["489", "(48) 9"],
		["4899999", "(48) 99999"],
		["48999991", "(48) 99999-1"],
		["48999991234", "(48) 99999-1234"],
		["(48) 99999-1234 99", "(48) 99999-1234"],
	])("%s → %s", (raw, masked) => {
		expect(maskWhatsapp(raw)).toBe(masked);
	});
});

describe("digits", () => {
	it("appends up to 11 digits and only digits", () => {
		expect(appendDigit("4899999123", "4")).toBe("48999991234");
		expect(appendDigit("48999991234", "5")).toBe("48999991234");
		expect(appendDigit("48", "x")).toBe("48");
		expect(backspace("489")).toBe("48");
		expect(backspace("")).toBe("");
	});

	it("valid only for a mobile with 11 digits", () => {
		expect(isValidWhatsapp("48999991234")).toBe(true);
		expect(isValidWhatsapp("4833334444")).toBe(false);
		expect(isValidWhatsapp("48333344445")).toBe(false);
	});
});

describe("name", () => {
	it("never starts nor doubles a space and stops at 40", () => {
		expect(appendNameChar("", " ")).toBe("");
		expect(appendNameChar("ANA", " ")).toBe("ANA ");
		expect(appendNameChar("ANA ", " ")).toBe("ANA ");
		expect(appendNameChar("ANA ", "B")).toBe("ANA B");
		expect(appendNameChar("A".repeat(40), "B")).toHaveLength(40);
		expect(appendNameChar("ANA", "BC")).toBe("ANA");
	});

	it("needs at least 3 letters", () => {
		expect(isValidName("AN ")).toBe(false);
		expect(isValidName("ANA")).toBe(true);
	});
});

describe("canSubmitForm", () => {
	it("needs name, WhatsApp and consent", () => {
		const form = { name: "ANA", phone: "48999991234", consent: true };
		expect(canSubmitForm(form)).toBe(true);
		expect(canSubmitForm({ ...form, consent: false })).toBe(false);
		expect(canSubmitForm({ ...form, phone: "489" })).toBe(false);
		expect(canSubmitForm({ ...form, name: "A" })).toBe(false);
	});
});
